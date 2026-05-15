import {
  Layers, ArrowLeftRight, Star, Banknote,
  Building2, Cpu, Gauge, Flame, Package, Clock,
  Wrench, Megaphone, FileCheck, Workflow
} from "lucide-react";
import { db } from "@/lib/db";
import { PageHeader, Card, CardHead, StatCard, Pill } from "@/components/ui/primitives";
import type { BuyerTier, PillVariant, TierDef, Offer } from "@/lib/db/types";

const TIER_VARIANT: Record<BuyerTier, PillVariant> = {
  T1: "muted",
  T2: "accent",
  T3: "blue",
  T4: "pos",
};

// T2 is the workhorse: highest defensible price to delivery effort.
const WORKHORSE: BuyerTier = "T2";

function ordered(tiers: TierDef[]): TierDef[] {
  const rank: Record<BuyerTier, number> = { T1: 0, T2: 1, T3: 2, T4: 3 };
  return [...tiers].sort((a, b) => rank[a.tier] - rank[b.tier]);
}

function bandSpread(t: TierDef): number {
  return t.monthlyHigh - t.monthlyLow;
}

function FactRow({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="col" style={{ gap: 4 }}>
      <span className="row gap-6 fs-11 text-faint" style={{ alignItems: "center" }}>
        <span className="row" style={{ color: "var(--text-faint)" }}>{icon}</span>
        {label}
      </span>
      <span className="fs-13 text-muted" style={{ lineHeight: 1.45 }}>{children}</span>
    </div>
  );
}

export default async function TiersPage() {
  const [tierDefs, offers] = await Promise.all([db.getTierDefs(), db.getOffers()]);
  const tiers = ordered(tierDefs);

  // StatCard math.
  const widest = tiers.reduce((w, t) => (bandSpread(t) > bandSpread(w) ? t : w), tiers[0]);
  const ceiling = tiers.reduce((c, t) => (t.monthlyHigh > c.monthlyHigh ? t : c), tiers[0]);
  const workhorse = tiers.find((t) => t.tier === WORKHORSE);

  // Map offers to the tiers they serve.
  const offersByTier: Record<BuyerTier, Offer[]> = { T1: [], T2: [], T3: [], T4: [] };
  for (const o of offers) {
    for (const t of o.targetBuyerTiers ?? []) offersByTier[t].push(o);
  }

  return (
    <div className="page">
      <PageHeader
        title="Buyer Tiers"
        desc="T1-T4 segments: who they are, what they pay, how we sell."
        actions={<button className="btn btn-ghost btn-sm">Export</button>}
      />

      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <StatCard
          label="Tiers tracked"
          value={String(tiers.length)}
          meta="T1 local to T4 enterprise"
          icon={<Layers size={15} />}
          accent
        />
        <StatCard
          label="Workhorse tier"
          value={workhorse ? workhorse.tier : "T2"}
          meta={workhorse ? workhorse.name : "Mid-market SMB"}
          icon={<Star size={15} />}
          delta={{ value: "best fit", direction: "up" }}
        />
        <StatCard
          label="Widest price band"
          value={widest.tier}
          meta={`${widest.priceBand} spread`}
          icon={<ArrowLeftRight size={15} />}
        />
        <StatCard
          label="Price ceiling"
          value={ceiling.priceBand}
          meta={`${ceiling.tier} ${ceiling.name}`}
          icon={<Banknote size={15} />}
        />
      </div>

      {/* Per-tier cards */}
      <div className="stack" style={{ marginBottom: 16 }}>
        {tiers.map((t, i) => {
          const tierOffers = offersByTier[t.tier];
          return (
            <Card key={t.id} className="card-pad fade-up" style={{ animationDelay: `${i * 40}ms` }}>
              <div className="row-between" style={{ alignItems: "flex-start", gap: 16 }}>
                <div className="col" style={{ gap: 8, minWidth: 0, flex: 1 }}>
                  <div className="row gap-8 wrap" style={{ alignItems: "center" }}>
                    <Pill variant={TIER_VARIANT[t.tier]}>{t.tier}</Pill>
                    <span className="fs-18 fw-650" style={{ letterSpacing: "-0.015em", lineHeight: 1.2 }}>
                      {t.name}
                    </span>
                    {t.tier === WORKHORSE && <Pill variant="accent"><Star size={11} /> Workhorse</Pill>}
                  </div>
                  <div className="fs-13 text-muted" style={{ lineHeight: 1.45 }}>{t.buyer}</div>
                </div>
                <div
                  className="card card-pad"
                  style={{
                    boxShadow: "none",
                    padding: "10px 14px",
                    minWidth: 132,
                    textAlign: "center",
                    background: "var(--accent-soft)",
                    borderColor: "var(--accent-line)",
                  }}
                >
                  <div className="eyebrow" style={{ color: "var(--accent-strong)" }}>Price band</div>
                  <div className="mono fs-20 fw-650 text-accent tnum" style={{ lineHeight: 1.1, marginTop: 2 }}>
                    {t.priceBand}
                  </div>
                </div>
              </div>

              {/* Who they are */}
              <div
                className="grid"
                style={{ gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 16, marginTop: 18 }}
              >
                <FactRow icon={<Building2 size={12} />} label="Firmographic">{t.firmographic}</FactRow>
                <FactRow icon={<Cpu size={12} />} label="Technographic">{t.technographic}</FactRow>
                <FactRow icon={<Gauge size={12} />} label="Buying readiness">{t.buyingReadiness}</FactRow>
              </div>

              {/* Pain + how we sell */}
              <div
                className="grid"
                style={{ gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: 16, marginTop: 16 }}
              >
                <FactRow icon={<Flame size={12} />} label="Pain">{t.pain}</FactRow>
                <FactRow icon={<Package size={12} />} label="Offer">{t.offer}</FactRow>
              </div>

              <div
                className="grid"
                style={{ gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: 16, marginTop: 16 }}
              >
                <FactRow icon={<Megaphone size={12} />} label="Motion">{t.motion}</FactRow>
                <FactRow icon={<FileCheck size={12} />} label="Proof asset">{t.proofAsset}</FactRow>
              </div>

              <FactRow icon={<Workflow size={12} />} label="Role by stage">
                <span style={{ display: "block", marginTop: 0 }}>{t.roleByStage}</span>
              </FactRow>

              {/* Quick stats + offers serving this tier */}
              <div
                className="row gap-8 wrap"
                style={{ marginTop: 16, paddingTop: 14, borderTop: "1px solid var(--border)", alignItems: "center" }}
              >
                <span className="row gap-6 fs-12 text-muted" style={{ alignItems: "center" }}>
                  <Clock size={12} /> Cycle <span className="mono fw-600">{t.cycle}</span>
                </span>
                <span className="text-faint">·</span>
                <span className="row gap-6 fs-12 text-muted" style={{ alignItems: "center" }}>
                  <Wrench size={12} /> Eng <span className="mono fw-600">{t.engWeeks} wks</span>
                </span>
                <span style={{ flex: 1 }} />
                <span className="fs-11 text-faint">Offers serving {t.tier}:</span>
                {tierOffers.length > 0 ? (
                  tierOffers.map((o) => (
                    <span key={o.id} className="badge">{o.name}</span>
                  ))
                ) : (
                  <span className="fs-12 text-faint">None mapped yet</span>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {/* Comparison table */}
      <Card>
        <CardHead title="Tier comparison" sub="Price, delivery effort, sales cycle, and motion side by side" />
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Tier</th>
                <th>Buyer</th>
                <th>Price band</th>
                <th>Eng weeks</th>
                <th>Cycle</th>
                <th>Motion</th>
              </tr>
            </thead>
            <tbody>
              {tiers.map((t) => (
                <tr key={t.id}>
                  <td>
                    <span className="row gap-8" style={{ alignItems: "center" }}>
                      <Pill variant={TIER_VARIANT[t.tier]}>{t.tier}</Pill>
                      <span className="cell-strong">{t.name}</span>
                    </span>
                  </td>
                  <td className="cell-sub">{t.buyer.split(",")[0]}</td>
                  <td className="mono tnum">{t.priceBand}</td>
                  <td className="mono tnum">{t.engWeeks}</td>
                  <td className="cell-sub">{t.cycle}</td>
                  <td className="cell-sub">{t.motion}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
