import { Crown, Target, Gauge, ArrowUpRight } from "lucide-react";
import { db } from "@/lib/db";
import { PageHeader, Card, CardHead, StatCard, Pill } from "@/components/ui/primitives";
import { OpportunitiesTable } from "./OpportunitiesTable";

export default async function OpportunitiesPage() {
  const opportunities = await db.getOpportunities();

  const topPick = opportunities[0];
  const avgScore = opportunities.length
    ? Math.round(opportunities.reduce((sum, o) => sum + o.score, 0) / opportunities.length)
    : 0;
  const pushCount = opportunities.filter((o) => o.actionVariant === "pos" || o.actionVariant === "accent").length;

  return (
    <div className="page">
      <PageHeader
        title="Opportunities"
        desc="Every offer × segment, ranked by live demand, competition, margin and capacity."
        actions={
          <>
            <button className="btn btn-ghost btn-sm">Export</button>
            <button className="btn btn-accent btn-sm">Re-rank now <ArrowUpRight size={14} /></button>
          </>
        }
      />

      <div className="grid grid-3" style={{ marginBottom: 16 }}>
        <StatCard
          label="Top pick"
          value={topPick?.offer ?? "—"}
          meta={topPick ? `${topPick.segment} · score ${topPick.score}` : undefined}
          icon={<Crown size={15} />}
          accent
        />
        <StatCard
          label="Open opportunities"
          value={String(opportunities.length)}
          meta={`${pushCount} marked to push or build`}
          icon={<Target size={15} />}
        />
        <StatCard
          label="Avg opportunity score"
          value={String(avgScore)}
          meta="Across all ranked pairs"
          icon={<Gauge size={15} />}
        />
      </div>

      <Card>
        <CardHead
          title="Offer × segment ranking"
          sub="Click a row for rationale, price guidance and confidence"
          right={<Pill variant="accent">{opportunities.length} ranked</Pill>}
        />
        <OpportunitiesTable opportunities={opportunities} />
      </Card>
    </div>
  );
}
