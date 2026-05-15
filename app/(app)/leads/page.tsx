import { Flame, CircleDollarSign, Gauge, Activity, Download } from "lucide-react";
import { db } from "@/lib/db";
import { PageHeader, StatCard } from "@/components/ui/primitives";
import { LeadsTable } from "./LeadsTable";

function fmtK(n: number) {
  return n >= 1000 ? `$${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}k` : `$${n}`;
}

export default async function LeadsPage() {
  const leads = await db.getLeads();

  const hot = leads.filter((l) => l.readiness === "Hot").length;
  const pipelineEv = leads.reduce((sum, l) => sum + l.expectedValue, 0);
  const avgBudget = Math.round(leads.reduce((s, l) => s + l.budgetTier, 0) / (leads.length || 1));
  const needsApproval = leads.filter((l) => l.needsHumanApproval).length;

  return (
    <div className="page">
      <PageHeader
        title="Leads"
        desc="Sourced, enriched, and tiered by expected value and budget band."
        actions={
          <button className="btn btn-ghost btn-sm">
            <Download size={14} /> Export
          </button>
        }
      />

      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <StatCard
          label="Hot leads"
          value={String(hot)}
          meta={`of ${leads.length} tracked`}
          icon={<Flame size={15} />}
          accent
          delta={{ value: "+2 this wk", direction: "up" }}
        />
        <StatCard
          label="Pipeline EV"
          value={fmtK(pipelineEv)}
          meta="Sum of expected value"
          icon={<CircleDollarSign size={15} />}
          delta={{ value: "+18%", direction: "up" }}
        />
        <StatCard
          label="Avg budget band"
          value={`${fmtK(avgBudget)}/mo`}
          meta="Across all tiers"
          icon={<Gauge size={15} />}
        />
        <StatCard
          label="Awaiting approval"
          value={String(needsApproval)}
          meta="Signal-triggered outreach"
          icon={<Activity size={15} />}
          delta={{ value: "review", direction: "flat" }}
        />
      </div>

      <LeadsTable leads={leads} />
    </div>
  );
}
