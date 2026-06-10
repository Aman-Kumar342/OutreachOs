import { requireUser } from "@/lib/auth";
import { CampaignsList } from "./campaigns-list";

export default async function CampaignsPage() {
  await requireUser();
  return (
    <div className="space-y-6">
      <header className="flex items-baseline justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Campaigns</h1>
          <p className="text-sm text-muted-foreground">
            Saved searches that run on schedule.
          </p>
        </div>
      </header>
      <CampaignsList />
    </div>
  );
}
