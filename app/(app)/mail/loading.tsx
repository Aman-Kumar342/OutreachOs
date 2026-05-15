import { Mail, Loader2 } from "lucide-react";
import { PageHeader, Card } from "@/components/ui/primitives";

export default function MailLoading() {
  return (
    <div className="page fade-up">
      <PageHeader
        title="Mail Studio"
        desc="Loading inbox + action board from Atlas…"
        actions={<span className="pill pill-accent"><Mail size={13} /> Atlas-powered</span>}
      />
      <Card>
        <div className="card-body" style={{ textAlign: "center", padding: "60px 20px", color: "var(--muted)" }}>
          <Loader2 size={28} className="spin" style={{ opacity: 0.6, marginBottom: 10 }} />
          <div className="fs-13">Reading conversations from the shared Supabase…</div>
        </div>
      </Card>
    </div>
  );
}
