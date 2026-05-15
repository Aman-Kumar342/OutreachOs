import {
  Users, Gauge, TrendingUp, Layers, Filter,
  Scale, Check, Cpu, Boxes, ArrowRight
} from "lucide-react";
import { db } from "@/lib/db";
import {
  PageHeader, Card, CardHead, StatCard, Pill, SegMeter, ProgressBar
} from "@/components/ui/primitives";

const MODE_LABEL: Record<string, string> = { normal: "Normal", raised: "Raised", locked: "Locked" };
const MODE_VARIANT: Record<string, "pos" | "amber" | "red"> = { normal: "pos", raised: "amber", locked: "red" };

export default async function CapacityPage() {
  const [agency, economics] = await Promise.all([db.getAgency(), db.getEconomics()]);

  const { capacityModel, throttle, currentStage, stages } = agency;
  const { engineers, deliveryMultiplier, productizationOffload, capacityCeiling, activeClients } = capacityModel;

  // Live formula numbers. Ceiling = engineers x multiplier x (1 + offload).
  const computedCeiling = Math.round(engineers * deliveryMultiplier * (1 + productizationOffload));
  const ceiling = capacityCeiling || computedCeiling;
  const slotsRemaining = Math.max(0, ceiling - activeClients);
  const utilization = ceiling > 0 ? Math.round((activeClients / ceiling) * 100) : 0;

  const mode = agency.capacity.qualificationMode;
  const mrrProgress = Math.round((agency.currentMrr / agency.targetMrr) * 100);

  // Stage context: where we are now, and the next stage target.
  const stageIdx = stages.findIndex((s) => s.id === currentStage);
  const stage = stageIdx >= 0 ? stages[stageIdx] : stages.find((s) => s.current);
  const nextStage = stageIdx >= 0 && stageIdx < stages.length - 1 ? stages[stageIdx + 1] : undefined;

  const offloadPct = Math.round(productizationOffload * 100);

  return (
    <div className="page">
      <PageHeader
        title="Capacity"
        desc="No hard 8-client wall. Delivery capacity scales with hiring and productization, recomputed live."
        actions={
          <>
            <button className="btn btn-ghost btn-sm">Adjust throttle</button>
            <button className="btn btn-accent btn-sm">Recalculate paths</button>
          </>
        }
      />

      {/* Summary tiles */}
      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <StatCard
          label="Capacity ceiling"
          value={`${ceiling} clients`}
          meta={`${engineers} eng x ${deliveryMultiplier} x (1 + ${offloadPct}%)`}
          icon={<Boxes size={15} />}
          accent
        />
        <StatCard
          label="Active clients"
          value={`${activeClients} / ${ceiling}`}
          meta={`${slotsRemaining} of ${ceiling} delivery slots open`}
          icon={<Users size={15} />}
        />
        <StatCard
          label="Utilization"
          value={`${utilization}%`}
          meta={MODE_LABEL[mode] ? `Qualification: ${MODE_LABEL[mode]}` : "Qualification mode"}
          icon={<Gauge size={15} />}
        />
        <StatCard
          label="MRR progress"
          value={`${mrrProgress}%`}
          meta={`$${agency.currentMrr.toLocaleString("en-US")} of $${agency.targetMrr.toLocaleString("en-US")}`}
          icon={<TrendingUp size={15} />}
        />
      </div>

      {/* Formula + utilization, and stage context */}
      <div className="grid" style={{ gridTemplateColumns: "minmax(0,1.35fr) minmax(0,1fr)", marginBottom: 16 }}>
        <Card>
          <CardHead
            title="Capacity formula"
            sub="Ceiling is derived, not fixed. Raise any input to raise the ceiling."
            right={<Pill variant={MODE_VARIANT[mode] ?? "muted"}>{MODE_LABEL[mode] ?? mode}</Pill>}
          />
          <div className="card-body stack">
            {/* The live formula */}
            <div
              className="row"
              style={{ flexWrap: "wrap", alignItems: "stretch", gap: 10 }}
            >
              <FormulaTerm icon={<Cpu size={14} />} label="Engineers" value={`${engineers}`} sub="builders shipping" />
              <FormulaOp>×</FormulaOp>
              <FormulaTerm icon={<Users size={14} />} label="Delivery multiplier" value={`${deliveryMultiplier}`} sub="clients per engineer" />
              <FormulaOp>×</FormulaOp>
              <FormulaTerm icon={<Boxes size={14} />} label="Productization" value={`1 + ${offloadPct}%`} sub="offload from templates" />
              <FormulaOp>=</FormulaOp>
              <FormulaTerm icon={<Layers size={14} />} label="Capacity ceiling" value={`${ceiling}`} sub="active clients" accent />
            </div>

            {/* Utilization meter */}
            <div style={{ borderTop: "1px solid var(--border)", paddingTop: 14 }}>
              <div className="row-between" style={{ marginBottom: 8 }}>
                <span className="row gap-8">
                  <Gauge size={14} className="text-muted" />
                  <span className="fs-13 fw-600">Active clients vs ceiling</span>
                </span>
                <span className="mono fs-13 text-muted">{activeClients} / {ceiling}</span>
              </div>
              <SegMeter used={activeClients} total={ceiling} />
              <div className="row-between" style={{ marginTop: 8 }}>
                <span className="fs-11 text-faint">{slotsRemaining} delivery slots still open at the current ceiling.</span>
                <span className="fs-11 mono text-muted">{utilization}% utilized</span>
              </div>
            </div>

            {offloadPct === 0 && (
              <div className="fs-12 text-muted" style={{ borderTop: "1px solid var(--border)", paddingTop: 12 }}>
                Productization offload is at 0% in the current stage, so the ceiling tracks headcount.
                Hiring a third engineer or shipping a productized retainer both lift it. The cap is not the constraint, throughput is.
              </div>
            )}
          </div>
        </Card>

        {/* Stage context */}
        <Card>
          <CardHead
            title="Stage context"
            sub="The ceiling moves as the agency moves through stages."
            right={<Pill variant="blue">{currentStage}</Pill>}
          />
          <div className="card-body stack">
            {stage && (
              <div>
                <div className="eyebrow" style={{ marginBottom: 8 }}>Current stage · {stage.id}</div>
                <dl className="kv">
                  <dt>MRR band</dt>
                  <dd className="mono">${stage.mrrFloor.toLocaleString("en-US")} to ${stage.mrrTarget.toLocaleString("en-US")}</dd>
                  <dt>Horizon</dt>
                  <dd>{stage.horizon}</dd>
                  <dt>Team</dt>
                  <dd>{stage.team}</dd>
                  <dt>Lever</dt>
                  <dd>{stage.lever}</dd>
                </dl>
              </div>
            )}

            {nextStage ? (
              <div style={{ borderTop: "1px solid var(--border)", paddingTop: 14 }}>
                <div className="eyebrow" style={{ marginBottom: 8 }}>
                  <span className="row gap-8" style={{ display: "inline-flex" }}>
                    Next target <ArrowRight size={11} /> {nextStage.id}
                  </span>
                </div>
                <div className="lrow" style={{ paddingTop: 0 }}>
                  <span className="dot dot-queued" style={{ marginTop: 4 }} />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="lrow-title">Reach ${nextStage.mrrFloor.toLocaleString("en-US")} MRR with {nextStage.team}</div>
                    <div className="lrow-sub">{nextStage.lever}. Mix shifts to {nextStage.mix}.</div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="fs-12 text-muted" style={{ borderTop: "1px solid var(--border)", paddingTop: 14 }}>
                Final stage. Growth here is compound: productized MRR runs off hours, not headcount.
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Throttle + how capacity reshapes the funnel */}
      <div className="grid" style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,1.25fr)", marginBottom: 16 }}>
        <Card>
          <CardHead title="Throttle settings" sub="Qualification bar the pipeline enforces right now" />
          <div className="card-body">
            <dl className="kv">
              <dt>Min lead score</dt>
              <dd className="mono">{throttle.minLeadScore}</dd>
              <dt>Min budget tier</dt>
              <dd className="mono">${throttle.minBudgetTier.toLocaleString("en-US")}/mo</dd>
              <dt>Price floor ×</dt>
              <dd className="mono">{throttle.priceFloorMultiplier.toFixed(2)}×</dd>
              <dt>Onboarding / mo</dt>
              <dd className="mono">{agency.capacity.usedOnboardingSlotsThisMonth} / {agency.capacity.onboardingSlotsPerMonth} used</dd>
              <dt>Qualification</dt>
              <dd><Pill variant={MODE_VARIANT[mode] ?? "muted"}>{MODE_LABEL[mode] ?? mode}</Pill></dd>
            </dl>
            <div className="fs-12 text-muted" style={{ marginTop: 14, borderTop: "1px solid var(--border)", paddingTop: 12 }}>
              As utilization climbs toward the ceiling, these thresholds rise so only the strongest fits get a slot.
              When the ceiling lifts through hiring or productization, they relax again.
            </div>
          </div>
        </Card>

        <Card>
          <CardHead title="How capacity reshapes the funnel" sub="Demand paced to what delivery can actually ship" />
          <div className="card-body" style={{ paddingTop: 6, paddingBottom: 6 }}>
            <div className="lrow">
              <span className="dot dot-review" style={{ marginTop: 2 }} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="lrow-title">Filling slots raises the bar</div>
                <div className="lrow-sub">
                  Near the ceiling, min lead score, budget tier, and price floor all rise. Weak fits get filtered, not forced in.
                </div>
              </div>
              <Filter size={15} className="text-faint" style={{ marginLeft: "auto" }} />
            </div>
            <div className="lrow">
              <span className="dot dot-queued" style={{ marginTop: 2 }} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="lrow-title">Outreach paced to deliverable demand</div>
                <div className="lrow-sub">
                  Sequences throttle down when slots are scarce, so the pipeline never outruns what engineering can ship.
                </div>
              </div>
              <Gauge size={15} className="text-faint" style={{ marginLeft: "auto" }} />
            </div>
            <div className="lrow">
              <span className="dot dot-live" style={{ marginTop: 2 }} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="lrow-title">Two levers raise the ceiling</div>
                <div className="lrow-sub">
                  Hire an engineer to add ~{deliveryMultiplier} slots, or ship a productized retainer so templates carry load no engineer has to.
                </div>
              </div>
              <Cpu size={15} className="text-faint" style={{ marginLeft: "auto" }} />
            </div>
            <div className="lrow">
              <span className="dot dot-draft" style={{ marginTop: 2 }} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="lrow-title">Higher ACV is the fastest lever</div>
                <div className="lrow-sub">
                  Lifting average contract value toward ${agency.targetAvgMrrPerClient.toLocaleString("en-US")} grows MRR with the same delivery load, before any hire is needed.
                </div>
              </div>
              <Scale size={15} className="text-faint" style={{ marginLeft: "auto" }} />
            </div>
          </div>
        </Card>
      </div>

      {/* Paths to target MRR */}
      <Card>
        <CardHead
          title={`Paths to $${(agency.targetMrr / 1000).toFixed(0)}k MRR`}
          sub={`${activeClients} clients live · ${mrrProgress}% to target in ${agency.timelineMonths} months`}
          right={<span className="pill pill-accent"><TrendingUp size={12} /> Path B recommended</span>}
        />
        <div style={{ marginTop: 14 }}>
          <ProgressBar value={mrrProgress} emerald />
        </div>
        <div className="tbl-wrap" style={{ marginTop: 14 }}>
          <table className="tbl">
            <thead>
              <tr>
                <th>Path</th>
                <th>Strategy</th>
                <th>Clients</th>
                <th>Avg / client</th>
                <th>Total MRR</th>
                <th>Capacity fit</th>
                <th className="right">Verdict</th>
              </tr>
            </thead>
            <tbody>
              {economics.map((e) => (
                <tr key={e.path} className={e.recommended ? "tr-highlight" : ""}>
                  <td><span className="badge">Path {e.path}</span></td>
                  <td className="cell-strong">{e.label}</td>
                  <td className="mono">{e.clients}</td>
                  <td className="mono">{e.avg}</td>
                  <td className="mono cell-strong">{e.total}</td>
                  <td className="cell-sub">{e.fit}</td>
                  <td className="right">
                    {e.recommended
                      ? <Pill variant="accent"><Check size={11} /> Recommended</Pill>
                      : <Pill variant="muted">{e.fit === "Needs hire" ? "Needs hire" : "Short"}</Pill>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card-foot fs-12 text-muted">
          Path B reaches target inside the current ceiling by lifting average contract value to ${agency.targetAvgMrrPerClient.toLocaleString("en-US")}.
          Higher-client paths only become a good fit once the ceiling is raised by a hire or a productized offer.
        </div>
      </Card>
    </div>
  );
}

/* ---------- Local presentational bits (server-safe) ---------- */
function FormulaTerm({
  icon, label, value, sub, accent = false
}: { icon: React.ReactNode; label: string; value: string; sub: string; accent?: boolean }) {
  return (
    <div
      className="col"
      style={{
        flex: "1 1 0",
        minWidth: 120,
        gap: 4,
        padding: "12px 14px",
        borderRadius: 10,
        border: "1px solid var(--border)",
        background: accent ? "var(--accent-soft, rgba(16,185,129,0.06))" : "var(--surface-2, transparent)"
      }}
    >
      <span className="row gap-6 fs-11 text-faint" style={{ alignItems: "center" }}>
        {icon}
        {label}
      </span>
      <span className={`tnum fw-700 ${accent ? "text-accent" : ""}`} style={{ fontSize: 22, lineHeight: 1 }}>{value}</span>
      <span className="fs-11 text-muted">{sub}</span>
    </div>
  );
}

function FormulaOp({ children }: { children: React.ReactNode }) {
  return (
    <span
      className="text-faint fw-600"
      style={{ display: "flex", alignItems: "center", fontSize: 18, padding: "0 2px" }}
      aria-hidden
    >
      {children}
    </span>
  );
}
