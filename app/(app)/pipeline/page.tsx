import {
  CircleDollarSign, Scale, Workflow, ArrowUpRight, Trophy, AlertCircle
} from "lucide-react";
import { db } from "@/lib/db";
import {
  PageHeader, Card, StatCard, Pill, ProgressBar
} from "@/components/ui/primitives";
import type { Deal } from "@/lib/db/types";

const STAGES: { key: Deal["stage"]; label: string }[] = [
  { key: "Discovery", label: "Discovery" },
  { key: "Proposal", label: "Proposal" },
  { key: "Negotiation", label: "Negotiation" },
  { key: "Won", label: "Won" }
];

const fmtMoney = (n: number) =>
  n >= 1000 ? `$${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}k` : `$${n}`;

function DealCard({ deal }: { deal: Deal }) {
  const won = deal.stage === "Won";
  return (
    <div
      className="card card-pad fade-up"
      style={{
        boxShadow: "none",
        padding: 12,
        background: won ? "var(--accent-soft)" : "var(--surface)",
        borderColor: won ? "var(--accent-line)" : "var(--border)"
      }}
    >
      <div className="row-between" style={{ alignItems: "flex-start", gap: 8 }}>
        <div style={{ minWidth: 0 }}>
          <div className="fs-13 fw-650" style={{ lineHeight: 1.25 }}>{deal.company}</div>
          <div className="card-sub" style={{ marginTop: 2 }}>{deal.offer}</div>
        </div>
        <span className="mono fw-650 tnum fs-13" style={{ whiteSpace: "nowrap" }}>
          {fmtMoney(deal.value)}
        </span>
      </div>

      <div style={{ marginTop: 10 }}>
        <div className="row-between fs-11 text-faint" style={{ marginBottom: 4 }}>
          <span>Close probability</span>
          <span className="mono tnum">{deal.closeProbability}%</span>
        </div>
        <ProgressBar value={deal.closeProbability} emerald={won || deal.closeProbability >= 60} />
      </div>

      <div className="row-between" style={{ marginTop: 10, gap: 8 }}>
        <span className="card-sub" style={{ minWidth: 0 }}>{deal.nextStep}</span>
        {won ? (
          <Pill variant="pos"><Trophy size={11} /> Won</Pill>
        ) : deal.needsHumanApproval ? (
          <Pill variant="amber"><AlertCircle size={11} /> Approval</Pill>
        ) : (
          <span className="badge" style={{ whiteSpace: "nowrap" }}>{deal.ageDays}d</span>
        )}
      </div>
    </div>
  );
}

export default async function PipelinePage() {
  const deals = await db.getDeals();
  const inFlight = deals.filter((d) => d.stage !== "Won" && d.stage !== "Lost");

  const totalValue = deals.reduce((sum, d) => sum + d.value, 0);
  const weightedValue = deals.reduce((sum, d) => sum + (d.value * d.closeProbability) / 100, 0);

  const columns = STAGES.map((s) => ({
    ...s,
    deals: deals
      .filter((d) => d.stage === s.key)
      .sort((a, b) => b.value * b.closeProbability - a.value * a.closeProbability)
  }));

  return (
    <div className="page">
      <PageHeader
        title="Pipeline"
        desc="Deals ranked by expected cash and close probability."
        actions={<>
          <button className="btn btn-ghost btn-sm">Export</button>
          <button className="btn btn-accent btn-sm">New deal <ArrowUpRight size={14} /></button>
        </>}
      />

      <div className="grid grid-3" style={{ marginBottom: 16 }}>
        <StatCard
          label="Total pipeline value"
          value={`$${(totalValue / 1000).toFixed(1)}k`}
          meta={`${deals.length} deals across all stages`}
          icon={<CircleDollarSign size={15} />}
          accent
        />
        <StatCard
          label="Weighted value"
          value={`$${(weightedValue / 1000).toFixed(1)}k`}
          meta="Value × close probability"
          icon={<Scale size={15} />}
        />
        <StatCard
          label="Deals in flight"
          value={`${inFlight.length}`}
          meta={`${fmtMoney(inFlight.reduce((s, d) => s + d.value, 0))} open · 1 won`}
          icon={<Workflow size={15} />}
        />
      </div>

      <div
        className="grid"
        style={{ gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 12, alignItems: "start" }}
      >
        {columns.map((col) => {
          const colValue = col.deals.reduce((s, d) => s + d.value, 0);
          return (
            <Card key={col.key} className="card-pad" style={{ background: "var(--surface-2)" }}>
              <div className="row-between" style={{ marginBottom: 12 }}>
                <div className="row gap-8">
                  <span className="section-title">{col.label}</span>
                  <span className="badge">{col.deals.length}</span>
                </div>
                <span className="mono tnum fs-11 text-faint">{fmtMoney(colValue)}</span>
              </div>
              <div className="col" style={{ gap: 10 }}>
                {col.deals.length === 0 ? (
                  <div className="fs-12 text-faint" style={{ padding: "12px 2px" }}>
                    No deals
                  </div>
                ) : (
                  col.deals.map((d) => <DealCard key={d.id} deal={d} />)
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
