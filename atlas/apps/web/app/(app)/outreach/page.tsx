import { requireUser } from "@/lib/auth";
import { OutreachPanel } from "./outreach-panel";

export default async function OutreachPage() {
  await requireUser();
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Outreach</h1>
        <p className="text-sm text-muted-foreground">
          Manage drafts, send via Gmail, and track replies.
        </p>
      </header>
      <OutreachPanel />
    </div>
  );
}
