import { Linkedin, AlertTriangle, Send, UserCheck, MessageSquare, CheckCircle2 } from "lucide-react";
import { PageHeader, Card, CardHead, StatCard } from "@/components/ui/primitives";
import { linkedinHealth, linkedinPipeline, type LinkedinHealth, type LinkedinPipelineRow } from "@/lib/atlas/client";
import { LinkedinDashboard } from "./LinkedinDashboard";

export const dynamic = "force-dynamic";

export default async function LinkedinStudioPage() {
  let health: LinkedinHealth | null = null;
  let pipeline: LinkedinPipelineRow[] = [];
  let error: string | null = null;
  try {
    [health, pipeline] = await Promise.all([linkedinHealth(), linkedinPipeline().catch(() => [])]);
  } catch (e) {
    error = (e as Error).message;
  }

  const n = (s: string) => pipeline.filter((r) => r.status === s).length;
  const inviteSent = n("invite_sent");
  const connected = n("connected") + n("messaging");
  const completed = n("completed");

  return (
    <div className="page fade-up">
      <PageHeader
        title="LinkedIn Studio"
        desc="Self-hosted LinkedIn outreach over the linkedin-agent-cli sidecar — discovery feeds the qualifier; connect → message → follow-ups run here, every action paced + capped by the guardrail."
        actions={<span className="pill" style={{ background: "#0a66c215", color: "#0a66c2" }}><Linkedin size={13} /> {health?.loggedIn ? health.self?.full_name ?? "connected" : "not connected"}</span>}
      />

      {error && (
        <Card style={{ padding: "10px 14px", marginBottom: 12, borderLeft: "3px solid var(--amber)" }}>
          <div className="row gap-8 fs-12" style={{ color: "var(--muted)" }}>
            <AlertTriangle size={13} style={{ color: "var(--amber)" }} /> {error}
          </div>
        </Card>
      )}

      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <StatCard label="Invites pending" value={String(inviteSent)} meta="awaiting acceptance" icon={<Send size={15} />} accent />
        <StatCard label="Connected" value={String(connected)} meta="messaging in progress" icon={<UserCheck size={15} />} />
        <StatCard label="Completed" value={String(completed)} meta="sequence finished" icon={<CheckCircle2 size={15} />} />
        <StatCard label="In pipeline" value={String(pipeline.length)} meta="total LinkedIn sequences" icon={<MessageSquare size={15} />} />
      </div>

      <LinkedinDashboard health={health} pipeline={pipeline} />
    </div>
  );
}
