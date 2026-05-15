import { Workflow, AlertTriangle, Zap, ShieldBan, CheckCircle2 } from "lucide-react";
import { PageHeader, Card, CardHead, StatCard } from "@/components/ui/primitives";
import { listAutoReplyRules, type AutoReplyRule } from "@/lib/atlas/client";
import { RulesManager } from "./RulesManager";

export const dynamic = "force-dynamic";

export default async function RulesPage() {
  let rows: AutoReplyRule[] = [];
  let error: string | null = null;
  try {
    rows = await listAutoReplyRules();
  } catch (e) {
    error = (e as Error).message;
  }

  const enabled = rows.filter((r) => r.enabled).length;

  return (
    <div className="page fade-up">
      <PageHeader
        title="Auto-reply rules"
        desc="Deterministic rules run on every inbound reply before sentiment routing. First match by priority wins — suppress, stop, hand off, snooze, or flag for a drafted reply. A built-in hard opt-out rule always runs last."
        actions={<span className="pill pill-accent"><Workflow size={13} /> runs on every reply</span>}
      />

      {error && (
        <Card style={{ padding: "10px 14px", marginBottom: 12, borderLeft: "3px solid var(--amber)" }}>
          <div className="row gap-8 fs-12" style={{ color: "var(--muted)" }}>
            <AlertTriangle size={13} style={{ color: "var(--amber)" }} /> {error}
          </div>
        </Card>
      )}

      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <StatCard label="Rules" value={String(rows.length)} meta={`${enabled} enabled`} icon={<Workflow size={15} />} accent />
        <StatCard label="Enabled" value={String(enabled)} meta="actively evaluated" icon={<CheckCircle2 size={15} />} />
        <StatCard label="Built-in" value="1" meta="hard opt-out → suppress" icon={<ShieldBan size={15} />} />
        <StatCard label="Evaluation" value="priority" meta="lowest number first" icon={<Zap size={15} />} />
      </div>

      <Card>
        <CardHead
          title="Rules"
          sub="Match by keyword, regex, sentiment, or any reply; then suppress / stop / handoff / reschedule / draft a reply."
          right={<span className="pill pill-amber"><Workflow size={12} /> evaluated by Atlas</span>}
        />
        <div className="card-body">
          <RulesManager initial={rows} disabled={!!error} />
        </div>
      </Card>
    </div>
  );
}
