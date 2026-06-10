import { requireUser } from "@/lib/auth";
import { DiscoverPanel } from "./discover-panel";

export default async function DiscoverPage() {
  await requireUser();
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Discover</h1>
        <p className="text-sm text-muted-foreground">
          Choose tiers, filters, and run discovery via Apify.
        </p>
      </header>
      <DiscoverPanel />
    </div>
  );
}
