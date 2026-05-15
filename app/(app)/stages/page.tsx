import {
  Layers, Gauge, Users, TrendingUp, ArrowRight, Check, Minus, Clock
} from "lucide-react";
import { db } from "@/lib/db";
import {
  PageHeader, Card, CardHead, StatCard, Pill, ProgressBar, SegMeter
} from "@/components/ui/primitives";
import type { Stage, HiringTrigger, PillVariant } from "@/lib/db/types";

const usd = (n: number) =>
  n >= 1000 ? `$${(n / 1000).toLocaleString("en-US", { maximumFractionDigits: 1 })}k` : `$${n}`;

const TRIGGER_META: Record<HiringTrigger["status"], { variant: PillVariant; label: string }> = {
  "not-yet": { variant: "muted", label: "Not yet" },
  approaching: { variant: "amber", label: "Approaching" },
  ready: { variant: "pos", label: "Ready" }
};

function StageCard({ stage }: { stage: Stage }) {
  return (
    <Card
      className="card-pad"
      style={{
        flex: "1 1 0",
        minWidth: 0,
        boxShadow: "none",
        borderColor: stage.current ? "var(--accent-line)" : "var(--border)",
        background: stage.current ? "var(--accent-soft)" : "var(--surface-2)"
      }}
    >
      <div className="row-between">
        <span className="badge">{stage.id}</span>
        {stage.current && <Pill variant="accent">You are here</Pill>}
      </div>
      <div className="mono fw-650" style={{ marginTop: 10, fontSize: 15 }}>
        {usd(stage.mrrFloor)} <span className="text-faint">→</span> {usd(stage.mrrTarget)}
      </div>
      <div className="fs-11 text-faint" style={{ marginTop: 2 }}>{stage.horizon}</div>
      <div className="stack" style={{ marginTop: 12, gap: 8 }}>
        <div className="kv"><span className="text-faint">Team</span><span className="fs-12">{stage.team}</span></div>
        <div className="kv"><span className="text-faint">Mix</span><span className="fs-12">{stage.mix}</span></div>
        <div className="kv"><span className="text-faint">Lever</span><span className="fs-12 fw-600">{stage.lever}</span></div>
      </div>
    </Card>
  );
}

export default async function StagesPage() {
  const [agency, stages, triggers] = await Promise.all([
    db.getAgency(), db.getStages(), db.getHiringTriggers()
  ]);

  const cap = agency.capacityModel;
  const current = stages.find((s) => s.id === agency.currentStage) ?? stages[0];
  const mrrToTarget = current ? Math.round((agency.currentMrr / current.mrrTarget) * 100) : 0;
  const offloadPct = Math.round(cap.productizationOffload * 100);
  const capUsedPct = cap.capacityCeiling > 0 ? Math.round((cap.activeClients / cap.capacityCeiling) * 100) : 0;

  return (
    <div className="page">
      <PageHeader
        title="Growth Stages"
        desc="S1 to S4: the staged path from $5k to $100k+ MRR."
        actions={<button className="btn btn-ghost btn-sm">Export</button>}
      />

      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <StatCard
          label="Current stage"
          value={agency.currentStage}
          meta={current?.horizon}
          icon={<Layers size={15} />}
          accent
        />
        <StatCard
          label="MRR vs stage target"
          value={usd(agency.currentMrr)}
          meta={current ? `${mrrToTarget}% to ${usd(current.mrrTarget)} target` : undefined}
          icon={<TrendingUp size={15} />}
          delta={{ value: `${mrrToTarget}%`, direction: "up" }}
        />
        <StatCard
          label="Capacity ceiling"
          value={String(cap.capacityCeiling)}
          meta={`${cap.activeClients} active · ${cap.capacityCeiling - cap.activeClients} open`}
          icon={<Gauge size={15} />}
        />
        <StatCard
          label="Engineers"
          value={String(cap.engineers)}
          meta={`${cap.deliveryMultiplier}x delivery each`}
          icon={<Users size={15} />}
        />
      </div>

      {/* Stage tracker */}
      <Card className="card-pad" style={{ marginBottom: 16 }}>
        <div className="row-between" style={{ marginBottom: 14 }}>
          <span className="section-title">Staged path</span>
          <span className="card-sub">Each stage changes the lever, not just the number.</span>
        </div>
        <div className="row" style={{ alignItems: "stretch", gap: 8, flexWrap: "nowrap" }}>
          {stages.map((s, i) => (
            <div key={s.id} className="row" style={{ alignItems: "center", gap: 8, flex: "1 1 0", minWidth: 0 }}>
              <StageCard stage={s} />
              {i < stages.length - 1 && (
                <ArrowRight size={16} className="text-faint" style={{ flexShrink: 0 }} />
              )}
            </div>
          ))}
        </div>
      </Card>

      <div className="grid" style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)" }}>
        {/* Capacity formula */}
        <Card>
          <CardHead
            title="Capacity formula"
            sub="What you can deliver before something breaks."
          />
          <div className="card-body">
            <div
              className="card card-pad"
              style={{ boxShadow: "none", background: "var(--surface-2)", borderColor: "var(--border)" }}
            >
              <div className="row" style={{ alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <div className="col" style={{ gap: 2 }}>
                  <span className="mono fs-22 fw-650 tnum">{cap.engineers}</span>
                  <span className="fs-11 text-faint">engineers</span>
                </div>
                <span className="mono fs-18 text-faint">×</span>
                <div className="col" style={{ gap: 2 }}>
                  <span className="mono fs-22 fw-650 tnum">{cap.deliveryMultiplier}</span>
                  <span className="fs-11 text-faint">delivery each</span>
                </div>
                <span className="mono fs-18 text-faint">×</span>
                <div className="col" style={{ gap: 2 }}>
                  <span className="mono fs-22 fw-650 tnum">{(1 + cap.productizationOffload).toFixed(2)}</span>
                  <span className="fs-11 text-faint">1 + {offloadPct}% offload</span>
                </div>
                <span className="mono fs-18 text-faint">=</span>
                <div className="col" style={{ gap: 2 }}>
                  <span className="mono fs-22 fw-650 tnum text-accent">{cap.capacityCeiling}</span>
                  <span className="fs-11 text-faint">ceiling</span>
                </div>
              </div>
            </div>

            <div style={{ marginTop: 16 }}>
              <div className="progress-labels">
                <span>Active clients vs ceiling</span>
                <span className="tnum">{cap.activeClients} / {cap.capacityCeiling}</span>
              </div>
              <div style={{ margin: "8px 0 10px" }}>
                <SegMeter used={cap.activeClients} total={cap.capacityCeiling} />
              </div>
              <ProgressBar value={capUsedPct} emerald={capUsedPct < 80} />
              <p className="fs-12 text-faint" style={{ marginTop: 10 }}>
                Productization offload is 0 at S1 to S2 and climbs toward 1.0 at S4. Until it moves,
                the only honest way to raise the ceiling is to hire, and hiring is gated on the
                triggers, not on optimism.
              </p>
            </div>
          </div>
        </Card>

        {/* Hiring triggers */}
        <Card>
          <CardHead
            title="Hiring triggers"
            sub="Hire on signal. Every condition must be true, not just the MRR one."
          />
          <div className="card-body" style={{ paddingTop: 4 }}>
            <div className="stack" style={{ gap: 10 }}>
              {triggers.map((t) => {
                const meta = TRIGGER_META[t.status];
                return (
                  <div
                    key={t.role}
                    className="card card-pad"
                    style={{ boxShadow: "none", background: "var(--surface-2)", borderColor: "var(--border)" }}
                  >
                    <div className="row-between">
                      <span className="fs-13 fw-600">{t.role}</span>
                      <Pill variant={meta.variant}>{meta.label}</Pill>
                    </div>
                    <div className="stack" style={{ gap: 6, marginTop: 8 }}>
                      {t.when.map((cond) => {
                        const done = t.status === "ready";
                        const near = t.status === "approaching";
                        return (
                          <div key={cond} className="row" style={{ alignItems: "flex-start", gap: 8 }}>
                            <span
                              className={`dot ${done ? "dot-live" : near ? "dot-review" : "dot-queued"}`}
                              style={{ marginTop: 4, flexShrink: 0 }}
                            />
                            {done
                              ? <Check size={13} className="text-pos" style={{ marginTop: 1, flexShrink: 0 }} />
                              : near
                                ? <Clock size={13} className="text-amber" style={{ marginTop: 1, flexShrink: 0 }} />
                                : <Minus size={13} className="text-faint" style={{ marginTop: 1, flexShrink: 0 }} />}
                            <span className="fs-12 text-muted">{cond}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </Card>
      </div>

      {/* Honest note */}
      <Card
        className="card-pad"
        style={{ marginTop: 16, borderColor: "var(--amber-line, var(--border))" }}
      >
        <div className="row" style={{ alignItems: "flex-start", gap: 10 }}>
          <span className="dot dot-review" style={{ marginTop: 5, flexShrink: 0 }} />
          <div className="col" style={{ gap: 4 }}>
            <span className="fs-13 fw-650">Reality check on the timeline</span>
            <p className="fs-12 text-muted" style={{ maxWidth: 760 }}>
              $100k in 6 months from a $5k start is not real. The staged path assumes 12 to 18
              disciplined months: raise ACV first, hire only when every trigger is true, and let
              productization carry the ceiling before you chase the next number. The dates above are
              guardrails, not promises.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
