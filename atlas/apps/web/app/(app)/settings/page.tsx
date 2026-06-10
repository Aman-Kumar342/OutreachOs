import { requireUser } from "@/lib/auth";
import { ConnectorsPanel } from "./connectors-panel";
import { SendingAccountsPanel } from "./sending-accounts-panel";

export default async function SettingsPage() {
  const { user, orgId, role } = await requireUser();
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>

      <section className="rounded-xl border border-border bg-card p-5">
        <h2 className="text-sm font-medium">Organization</h2>
        <dl className="mt-3 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted-foreground">Org ID</dt>
            <dd className="font-mono text-xs">{orgId}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">You</dt>
            <dd>{user.email}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Role</dt>
            <dd className="capitalize">{role}</dd>
          </div>
        </dl>
      </section>

      <ConnectorsPanel />
      <SendingAccountsPanel />
    </div>
  );
}
