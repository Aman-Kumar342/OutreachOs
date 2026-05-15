import { ShieldBan, AlertTriangle, Mail, Globe, Ban } from "lucide-react";
import { PageHeader, Card, CardHead, StatCard } from "@/components/ui/primitives";
import { listSuppressions, type Suppression } from "@/lib/atlas/client";
import { SuppressionManager } from "./SuppressionManager";

export const dynamic = "force-dynamic";

export default async function SuppressionsPage() {
  let rows: Suppression[] = [];
  let error: string | null = null;
  try {
    rows = await listSuppressions();
  } catch (e) {
    error = (e as Error).message;
  }

  const emails = rows.filter((r) => r.kind === "email").length;
  const domains = rows.filter((r) => r.kind === "domain").length;
  const unsubs = rows.filter((r) => r.reason === "unsubscribe").length;

  return (
    <div className="page fade-up">
      <PageHeader
        title="Suppression list"
        desc="Addresses and domains no mailbox will ever contact — opt-outs, bounces, complaints, and manual blocks. Enforced as a hard gate on every send (sequence + one-off). Negative replies auto-suppress."
        actions={<span className="pill pill-amber"><ShieldBan size={13} /> hard send gate</span>}
      />

      {error && (
        <Card style={{ padding: "10px 14px", marginBottom: 12, borderLeft: "3px solid var(--amber)" }}>
          <div className="row gap-8 fs-12" style={{ color: "var(--muted)" }}>
            <AlertTriangle size={13} style={{ color: "var(--amber)" }} /> {error}
          </div>
        </Card>
      )}

      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <StatCard label="Suppressed" value={String(rows.length)} meta="total entries" icon={<Ban size={15} />} accent />
        <StatCard label="Emails" value={String(emails)} meta="individual addresses" icon={<Mail size={15} />} />
        <StatCard label="Domains" value={String(domains)} meta="whole-domain blocks" icon={<Globe size={15} />} />
        <StatCard label="Opt-outs" value={String(unsubs)} meta="auto + manual unsubscribes" icon={<ShieldBan size={15} />} />
      </div>

      <Card>
        <CardHead
          title="Suppressed contacts"
          sub="Add an email (never email this person) or a bare domain (block the whole company). Removing an entry re-allows contact."
          right={<span className="pill pill-amber"><ShieldBan size={12} /> enforced by Atlas on send</span>}
        />
        <div className="card-body">
          <SuppressionManager initial={rows} disabled={!!error} />
        </div>
      </Card>
    </div>
  );
}
