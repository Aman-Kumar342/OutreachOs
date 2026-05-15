import { Sparkles, Loader2 } from "lucide-react";
import { db } from "@/lib/db";
import { PageHeader, Card } from "@/components/ui/primitives";
import { InspoView } from "./InspoView";

export const dynamic = "force-dynamic";

export default async function InspoPage() {
  const data = await db.getInspoPosts();
  const ready = data && Array.isArray(data.posts) && data.posts.length > 0;

  return (
    <div className="page fade-up">
      <PageHeader
        title="Inspo Posts"
        desc={
          ready
            ? `${data!.posts.length} ready-to-post LinkedIn posts, voice-matched to you, grounded in our LinkedIn outliers + proof library. Targeting ${data!.icp?.primary?.slice(0, 80) ?? "your ICP"}.`
            : "Heavy multi-agent research-and-write pipeline. Mines our LinkedIn deep-dive + outliers + proof library, web-searches what's working for the SaaS-MVP → $10k+ multi-agent ICP, and ships 20 outcome-led posts plus a Sales Nav + contractor-job playbook."
        }
        actions={<span className="pill pill-accent"><Sparkles size={13} /> Inspo Posts</span>}
      />

      {!ready && (
        <Card>
          <div className="card-body" style={{ textAlign: "center", padding: "48px 24px" }}>
            <Loader2 size={28} style={{ opacity: 0.4, marginBottom: 10 }} />
            <div className="fw-600">No inspo posts generated yet</div>
            <div className="fs-13 text-muted" style={{ marginTop: 6 }}>
              Run the <span className="mono">inspo-posts</span> workflow to generate them. It mines our LinkedIn intelligence and writes ~20 ready-to-post posts targeting SaaS-MVP / multi-agent / $10k+ buyers.
            </div>
          </div>
        </Card>
      )}

      {ready && <InspoView data={data!} />}
    </div>
  );
}
