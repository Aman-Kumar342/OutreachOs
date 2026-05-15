import { LeadDrawerProvider } from "@/components/mail/LeadDrawer";

// Wraps every Mail Studio page so any surface (Inbox, Action Board, Outbox) can
// open the unified lead-detail drawer via useLeadDrawer().openLead(leadId).
export default function MailLayout({ children }: { children: React.ReactNode }) {
  return <LeadDrawerProvider>{children}</LeadDrawerProvider>;
}
