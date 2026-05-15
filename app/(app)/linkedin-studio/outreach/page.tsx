import { Send, AlertTriangle, Inbox } from "lucide-react";
import { PageHeader, Card, CardHead } from "@/components/ui/primitives";
import { linkedinEligibleLeads, type LinkedinEligibleLead } from "@/lib/atlas/client";
import { OutreachPanel } from "./OutreachPanel";

export const dynamic = "force-dynamic";

export default async function LinkedinOutreachPage() {
  let leads: LinkedinEligibleLead[] = [];
  let error: string | null = null;
  try {
    leads = await linkedinEligibleLeads();
  } catch (e) {
    error = (e as Error).message;
  }

  return (
    <div className="page fade-up">
      <PageHeader
        title="Outreach"
        desc="Draft the connection-request opener + follow-ups for a promoted LinkedIn lead, then start the sequence. Sending the connect, the opener on accept, and the follow-ups are all paced + capped by the guardrail; a reply hands the lead off."
        actions={<span className="pill pill-accent"><Send size={13} /> connect → message → follow-ups</span>}
      />

      {error && (
        <Card style={{ padding: "10px 14px", marginBottom: 12, borderLeft: "3px solid var(--amber)" }}>
          <div className="row gap-8 fs-12" style={{ color: "var(--muted)" }}>
            <AlertTriangle size={13} style={{ color: "var(--amber)" }} /> {error} — needs Atlas reachable.
          </div>
        </Card>
      )}

      <Card>
        <CardHead title="Prepare + start outreach" sub="Leads with a LinkedIn handle that aren't in a sequence yet. Existing agent-written drafts load automatically — edit, then start." right={<Inbox size={15} style={{ color: "var(--muted)" }} />} />
        <div className="card-body">
          <OutreachPanel leads={leads} />
        </div>
      </Card>
    </div>
  );
}
