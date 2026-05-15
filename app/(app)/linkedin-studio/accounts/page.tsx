import { AtSign, AlertTriangle, ShieldCheck, Send, Eye, MessageSquare, ExternalLink } from "lucide-react";
import { PageHeader, Card, CardHead, StatCard, Pill } from "@/components/ui/primitives";
import { linkedinPolicy, linkedinHealth, type LinkedinAccountStatus, type LinkedinHealth } from "@/lib/atlas/client";
import { RegisterAccountButton } from "./RegisterAccountButton";

export const dynamic = "force-dynamic";

const STATUS_VARIANT: Record<string, "pos" | "amber" | "red" | "muted"> = {
  active: "pos", warming: "amber", paused: "red", error: "red",
};

function Bar({ used, cap }: { used: number; cap: number }) {
  const pct = cap > 0 ? Math.min(100, Math.round((100 * used) / cap)) : 0;
  return (
    <div className="row gap-6" style={{ alignItems: "center" }}>
      <div style={{ width: 60, height: 5, background: "var(--border)", borderRadius: 3, overflow: "hidden" }}>
        <div style={{ width: `${pct}%`, height: "100%", background: pct >= 100 ? "var(--red)" : pct >= 70 ? "var(--amber)" : "var(--positive)" }} />
      </div>
      <span className="mono fs-11">{used}/{cap}</span>
    </div>
  );
}

export default async function LinkedinAccountsPage() {
  let accounts: LinkedinAccountStatus[] = [];
  let health: LinkedinHealth | null = null;
  let error: string | null = null;
  try {
    const [pol, h] = await Promise.all([linkedinPolicy(), linkedinHealth().catch(() => null)]);
    accounts = pol.accounts;
    health = h;
  } catch (e) {
    error = (e as Error).message;
  }

  const checkpointed = accounts.filter((a) => (a.lastError ?? "").startsWith("auth:"));

  return (
    <div className="page fade-up">
      <PageHeader
        title="Accounts & Session"
        desc="The LinkedIn account(s) outreach runs from, today's usage against the warm-up-ramped caps, and the live sidecar session. When LinkedIn challenges, resolve it in the browser the session owner opened."
        actions={<span className="pill pill-amber"><ShieldCheck size={13} /> guardrail-paced</span>}
      />

      {error && (
        <Card style={{ padding: "10px 14px", marginBottom: 12, borderLeft: "3px solid var(--amber)" }}>
          <div className="row gap-8 fs-12" style={{ color: "var(--muted)" }}><AlertTriangle size={13} style={{ color: "var(--amber)" }} /> {error}</div>
        </Card>
      )}

      {checkpointed.length > 0 && (
        <Card style={{ padding: "12px 14px", marginBottom: 12, borderLeft: "3px solid var(--red)" }}>
          <div className="row gap-8 fs-13" style={{ alignItems: "flex-start" }}>
            <AlertTriangle size={15} style={{ color: "var(--red)", marginTop: 2 }} />
            <div>
              <div className="fw-600">Action needed — LinkedIn checkpoint</div>
              <div className="text-muted fs-12" style={{ marginTop: 3 }}>
                {checkpointed.length} account(s) paused on an auth/checkpoint challenge. Open the session-owner browser and resolve it, then re-activate the account. The sequence resumes automatically once active.
              </div>
            </div>
          </div>
        </Card>
      )}

      <div className="grid grid-3" style={{ marginBottom: 16 }}>
        <StatCard label="Session" value={health?.loggedIn ? "Live" : health?.ok ? "Not logged in" : "Not set up"} meta={health?.loggedIn ? health.self?.full_name ?? "" : health?.session ?? "—"} icon={<AtSign size={15} />} accent />
        <StatCard label="Accounts" value={String(accounts.length)} meta={`${accounts.filter((a) => a.usable).length} active`} icon={<ShieldCheck size={15} />} />
        <StatCard label="Checkpoints" value={String(checkpointed.length)} meta={checkpointed.length ? "need a human" : "clear"} icon={<AlertTriangle size={15} />} />
      </div>

      <Card>
        <CardHead title="Sending accounts" sub="Daily usage vs warm-up-ramped caps. Caps grow with account age; reads (search/profile) are capped alongside connects + messages." />
        <div className="card-body">
          {accounts.length === 0 ? (
            <RegisterAccountButton loggedIn={!!health?.loggedIn} />
          ) : (
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Account</th><th>Status</th><th>Age</th><th><Send size={11} /> Connects</th><th><MessageSquare size={11} /> Messages</th><th><Eye size={11} /> Views</th><th>Note</th>
                  </tr>
                </thead>
                <tbody>
                  {accounts.map((a) => (
                    <tr key={a.id} style={{ opacity: a.usable ? 1 : 0.6 }}>
                      <td className="fs-13 fw-600">{a.profileUrl ? <a href={a.profileUrl} target="_blank" rel="noreferrer">{a.name} <ExternalLink size={9} /></a> : a.name}</td>
                      <td><Pill variant={STATUS_VARIANT[a.status] ?? "muted"}>{a.status}</Pill></td>
                      <td className="mono fs-12">{a.ageDays}d</td>
                      <td><Bar used={a.connectsToday} cap={a.effectiveConnectCap} /></td>
                      <td><Bar used={a.msgsToday} cap={a.effectiveMsgCap} /></td>
                      <td><Bar used={a.viewsToday} cap={a.effectiveViewCap} /></td>
                      <td className="cell-sub fs-11">{a.lastError ?? ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
