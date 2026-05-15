import { AlertTriangle } from "lucide-react";
import { PageHeader } from "@/components/ui/primitives";
import { getPipeline, atlasConfigured, type PipelineLead } from "@/lib/atlas/client";
import { OutreachReview } from "./OutreachReview";

export const dynamic = "force-dynamic";

export default async function OutreachPage() {
  const cfg = atlasConfigured();
  let pipeline: PipelineLead[] = [];
  let error: string | null = null;

  if (!cfg.ok) {
    error = `Atlas not configured (missing: ${cfg.missing.join(", ")}).`;
  } else {
    try {
      pipeline = await getPipeline();
    } catch (e) {
      error = (e as Error).message;
    }
  }

  return (
    <div className="page">
      <PageHeader
        title="Outreach"
        desc="Review AI-drafted sequences from Atlas, then approve to send — every send is human-approved."
        actions={
          <span className="pill pill-amber"><AlertTriangle size={12} /> Human-approved sends</span>
        }
      />
      <OutreachReview initial={pipeline} initialError={error} />
    </div>
  );
}
