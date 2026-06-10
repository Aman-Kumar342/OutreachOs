import { requireUser } from "@/lib/auth";
import { LeadDetail } from "./lead-detail";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function LeadDetailPage({ params }: Props) {
  const { id } = await params;
  const { supabase, orgId } = await requireUser();

  // SSR: fetch the lead + company for initial render.
  const { data: lead } = await supabase
    .from("leads")
    .select(`
      id, tier, pipeline_stage, status, overall_score, ai_opportunity_score,
      budget_score, priority_score, est_monthly_value_cents, top_opportunities,
      created_at, outreach_status, suggested_asset,
      companies!inner(id, name, domain, industry, country, city, employee_count, has_website, website_url, phone, socials),
      contacts(id, full_name, first_name, last_name, title, email, phone, is_decision_maker)
    `)
    .eq("id", id)
    .eq("organization_id", orgId)
    .single();

  if (!lead) {
    return (
      <div className="py-20 text-center text-muted-foreground">
        Lead not found.
      </div>
    );
  }

  return <LeadDetail lead={lead as any} orgId={orgId} />;
}
