import { AtSign, AlertTriangle, Mail, ShieldCheck, Activity } from "lucide-react";
import { PageHeader, Card, CardHead, Pill, StatCard } from "@/components/ui/primitives";
import { getMailboxes } from "@/lib/atlas/mail";
import { AddMailboxForm } from "./AddMailboxForm";

export const dynamic = "force-dynamic";

const STATUS_VARIANT: Record<string, "pos" | "amber" | "red" | "muted"> = {
  active: "pos", warming: "amber", paused: "muted", error: "red",
};

function fmtAge(ts: string | null) {
  if (!ts) return "never";
  const ms = Date.now() - new Date(ts).getTime();
  const h = Math.floor(ms / 3600_000);
  if (h < 1) return "just now";
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export default async function MailboxesPage() {
  const { mailboxes, error } = await getMailboxes();
  const active = mailboxes.filter((m) => m.status === "active").length;
  const totalCap = mailboxes.filter((m) => m.status === "active").reduce((s, m) => s + m.dailyCap, 0);
  const sentToday = mailboxes.reduce((s, m) => s + m.sentToday, 0);

  return (
    <div className="page fade-up">
      <PageHeader
        title="Mailboxes"
        desc="Sending accounts Atlas rotates across — Gmail + Smartlead SMTP. Warmup status, daily caps, and today's volume. Add Smartlead mailboxes as SMTP accounts in Atlas."
        actions={<AddMailboxForm />}
      />

      {error && (
        <Card style={{ padding: "10px 14px", marginBottom: 12, borderLeft: "3px solid var(--amber)" }}>
          <div className="row gap-8 fs-12" style={{ color: "var(--muted)" }}>
            <AlertTriangle size={13} style={{ color: "var(--amber)" }} /> {error}
          </div>
        </Card>
      )}

      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <StatCard label="Mailboxes" value={String(mailboxes.length)} meta={`${active} active`} icon={<Mail size={15} />} accent />
        <StatCard label="Daily capacity" value={String(totalCap)} meta="sends/day across active boxes" icon={<ShieldCheck size={15} />} />
        <StatCard label="Sent today" value={String(sentToday)} meta={totalCap ? `${Math.round((100 * sentToday) / totalCap)}% of capacity` : "—"} icon={<Activity size={15} />} />
        <StatCard label="Warming" value={String(mailboxes.filter((m) => m.status === "warming").length)} meta="not yet sending cold" icon={<AlertTriangle size={15} />} />
      </div>

      <Card>
        <CardHead title="Sending accounts" sub="Atlas rotates to the least-used active mailbox under its daily cap (deliverability guardrail)." right={<span className="pill pill-amber"><ShieldCheck size={12} /> rotation + caps by Atlas</span>} />
        <div className="card-body">
          {mailboxes.length === 0 && !error && (
            <div className="text-muted fs-13" style={{ padding: "24px 0", textAlign: "center" }}>
              No sending accounts yet. Connect Gmail, or add a Smartlead/SMTP mailbox (host/port/user/pass) with the <span className="mono">Add mailbox</span> form above — creds are verified + encrypted in the DB.
            </div>
          )}
          {mailboxes.length > 0 && (
            <div className="tbl-wrap">
              <table className="tbl">
                <thead><tr>
                  <th>Mailbox</th><th>Type</th><th>Status</th>
                  <th className="right">Sent today</th><th className="right">Daily cap</th>
                  <th className="right">Last sent</th><th>Health</th>
                </tr></thead>
                <tbody>
                  {mailboxes.map((m) => {
                    const pct = m.dailyCap ? Math.min(100, Math.round((100 * m.sentToday) / m.dailyCap)) : 0;
                    return (
                      <tr key={m.id}>
                        <td>
                          <div className="cell-strong">{m.fromEmail}</div>
                          {m.fromName && <div className="cell-sub">{m.fromName}</div>}
                        </td>
                        <td><span className="pill pill-muted" style={{ fontSize: 10 }}>{m.type === "smtp" ? "SMTP (Smartlead)" : "Gmail"}</span></td>
                        <td><Pill variant={STATUS_VARIANT[m.status] ?? "muted"}>{m.status}</Pill></td>
                        <td className="right mono tnum">{m.sentToday}</td>
                        <td className="right">
                          <div className="mono tnum">{m.dailyCap}</div>
                          <div style={{ height: 3, background: "var(--border)", borderRadius: 2, marginTop: 3, overflow: "hidden" }}>
                            <div style={{ width: `${pct}%`, height: "100%", background: pct >= 100 ? "var(--red)" : "var(--accent-strong)" }} />
                          </div>
                        </td>
                        <td className="right cell-sub">{fmtAge(m.lastSentAt)}</td>
                        <td>{m.lastError ? <span className="fs-11" style={{ color: "var(--red)" }} title={m.lastError}>error</span> : <span className="fs-11" style={{ color: "var(--positive)" }}>ok</span>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
