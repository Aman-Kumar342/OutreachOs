import { Search, AlertTriangle, Compass, Users } from "lucide-react";
import { PageHeader, Card, CardHead } from "@/components/ui/primitives";
import { linkedinHealth, linkedinDiscoveries, type LinkedinDiscovery } from "@/lib/atlas/client";
import { DiscoverPanel } from "./DiscoverPanel";
import { DiscoveredList } from "./DiscoveredList";

export const dynamic = "force-dynamic";

export default async function LinkedinDiscoverPage() {
  let loggedIn = false;
  let reason = "Atlas unreachable";
  let error: string | null = null;
  let discoveries: LinkedinDiscovery[] = [];
  try {
    const [h, d] = await Promise.all([linkedinHealth(), linkedinDiscoveries().catch(() => [] as LinkedinDiscovery[])]);
    loggedIn = h.loggedIn;
    if (!loggedIn) reason = h.cliInstalled ? "Session not logged in" : "Sidecar not installed";
    discoveries = d;
  } catch (e) {
    error = (e as Error).message;
  }

  return (
    <div className="page fade-up">
      <PageHeader
        title="Discover"
        desc="Search LinkedIn for people matching a niche + titles. Everyone a search finds is saved to your Discovered list below — send any of them straight to outreach, all without leaving the Studio."
        actions={<span className="pill pill-accent"><Compass size={13} /> search → outreach</span>}
      />

      {error && (
        <Card style={{ padding: "10px 14px", marginBottom: 12, borderLeft: "3px solid var(--amber)" }}>
          <div className="row gap-8 fs-12" style={{ color: "var(--muted)" }}>
            <AlertTriangle size={13} style={{ color: "var(--amber)" }} /> {error} — discovery needs Atlas reachable + a logged-in session.
          </div>
        </Card>
      )}

      <Card style={{ marginBottom: 16 }}>
        <CardHead title="Find people on LinkedIn" sub="Keyword + title search via the sidecar. Keep runs small on a fresh account — LinkedIn throttles search aggressively until it warms up." right={<Search size={15} style={{ color: "var(--muted)" }} />} />
        <div className="card-body">
          <DiscoverPanel disabled={!loggedIn} reason={error ?? reason} />
        </div>
      </Card>

      <Card>
        <CardHead title={`Discovered people (${discoveries.length})`} sub="Saved from every search and kept here. Click Outreach on anyone to make them actionable, then draft + send from the Outreach tab." right={<Users size={15} style={{ color: "var(--muted)" }} />} />
        <div className="card-body">
          <DiscoveredList discoveries={discoveries} />
        </div>
      </Card>
    </div>
  );
}
