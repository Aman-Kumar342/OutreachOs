import { Filter, Sparkles, Inbox, Archive, Trophy } from "lucide-react";
import { PageHeader, Card, CardHead, StatCard } from "@/components/ui/primitives";
import { db } from "@/lib/db";
import type { LeadTierEntry } from "@/lib/db/types";
import { QualifiedLeads } from "./QualifiedLeads";

export const dynamic = "force-dynamic";

export default async function QualifiedLeadsPage() {
  const data = await db.getLeadTiers();
  const A = Object.values(data.tiers?.A ?? {}) as LeadTierEntry[];
  const B = Object.values(data.tiers?.B ?? {}) as LeadTierEntry[];
  const C = Object.values(data.tiers?.C ?? {}) as LeadTierEntry[];
  A.sort((a, b) => b.composite - a.composite);
  B.sort((a, b) => b.composite - a.composite);

  const promoted = A.filter((e) => e.atlasLeadId).length;

  return (
    <div className="page fade-up">
      <PageHeader
        title="Qualified leads"
        desc="A/B/C output of the Claude Code multi-agent qualifier. Tier A is outreach-ready; Tier B is a review queue (one proof from A); Tier C is archived. To refresh, run the qualifier in a Claude Code session: “find me leads in <niche>”."
        actions={<span className="pill pill-accent"><Sparkles size={13} /> {data.niche ?? "no run yet"}</span>}
      />

      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <StatCard label="Tier A" value={String(A.length)} meta={`${promoted} in pipeline`} icon={<Trophy size={15} />} accent />
        <StatCard label="Tier B (review)" value={String(B.length)} meta="one proof from A" icon={<Inbox size={15} />} />
        <StatCard label="Tier C" value={String(C.length)} meta="archived" icon={<Archive size={15} />} />
        <StatCard label="Niche" value={data.niche ? "✓" : "—"} meta={data.niche ?? "run the qualifier"} icon={<Filter size={15} />} />
      </div>

      {A.length === 0 && B.length === 0 && C.length === 0 ? (
        <Card>
          <div className="card-body text-muted fs-13" style={{ padding: "28px 0", textAlign: "center" }}>
            <Filter size={22} style={{ opacity: 0.4, marginBottom: 8 }} />
            <div>No qualifier run yet. In a Claude Code session, say <span className="mono">“find me leads in &lt;niche&gt;”</span> — pick a niche where the ICP are buyers (e.g. a vertical SaaS that needs automation), not builders of it.</div>
          </div>
        </Card>
      ) : (
        <QualifiedLeads niche={data.niche} A={A} B={B} C={C} />
      )}
    </div>
  );
}
