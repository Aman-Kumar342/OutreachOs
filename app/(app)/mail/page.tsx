import { Mail } from "lucide-react";
import { PageHeader } from "@/components/ui/primitives";
import { getInbox, getMailLeads, computeOverview } from "@/lib/atlas/mail";
import { MailDashboard } from "./MailDashboard";

export const dynamic = "force-dynamic";

export default async function MailPage() {
  const [inbox, leadsRes] = await Promise.all([getInbox(), getMailLeads()]);
  const overview = computeOverview(inbox.emails, leadsRes.leads);
  const truncated = inbox.truncated || leadsRes.truncated;
  const error = inbox.error || leadsRes.error || overview.error;

  return (
    <div className="page fade-up">
      <PageHeader
        title="Mail Studio"
        desc="All-in-one mail control surface: every conversation, every action, every sequence — over Atlas's mail engine. Claude Code generates the leads, offers + drafts (no DeepSeek); Atlas sends + polls."
        actions={<span className="pill pill-accent"><Mail size={13} /> Atlas-powered</span>}
      />
      <MailDashboard
        initialEmails={inbox.emails}
        initialLeads={leadsRes.leads}
        initialOverview={{ ...overview, error }}
        truncated={truncated}
      />
    </div>
  );
}
