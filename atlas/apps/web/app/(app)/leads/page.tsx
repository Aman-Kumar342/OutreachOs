import { requireUser } from "@/lib/auth";
import { LeadsGrid } from "./leads-grid";

export default async function LeadsPage() {
  const { orgId, supabase } = await requireUser();

  // Initial server-side fetch (fast first paint).
  const { data: leads } = await supabase
    .from("leads")
    .select(`
      id, tier, pipeline_stage, status, overall_score, ai_opportunity_score,
      budget_score, priority_score, est_monthly_value_cents, top_opportunities,
      created_at, discovery_query, analysis_status, analysis_completed_at,
      companies!inner(name, domain, industry, country, city, employee_count, has_website)
    `)
    .eq("organization_id", orgId)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(1000);

  return (
    <div className="space-y-6">
      <header className="flex items-baseline justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Leads</h1>
          <p className="text-sm text-muted-foreground">
            {leads?.length ?? 0} leads. Newest discoveries first.
          </p>
        </div>
      </header>
      <LeadsGrid initialLeads={leads ?? []} orgId={orgId} />
    </div>
  );
}
