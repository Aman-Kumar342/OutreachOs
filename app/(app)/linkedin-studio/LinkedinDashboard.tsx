"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Square, ExternalLink, AlertTriangle, Terminal, CheckCircle2 } from "lucide-react";
import { Card, CardHead, Pill } from "@/components/ui/primitives";
import { useToast } from "@/components/ui/Toast";
import type { LinkedinHealth, LinkedinPipelineRow } from "@/lib/atlas/client";

const STATUS_VARIANT: Record<string, "pos" | "accent" | "amber" | "red" | "blue" | "muted"> = {
  invite_sent: "amber", connected: "blue", messaging: "accent", completed: "pos",
  stopped: "muted", failed: "red", paused: "red",
};

function fmtAge(ts: string | null) {
  if (!ts) return "—";
  const ms = Date.now() - new Date(ts).getTime();
  const h = Math.floor(Math.abs(ms) / 3600_000);
  const ahead = ms < 0;
  if (h < 1) return ahead ? "soon" : "just now";
  if (h < 24) return ahead ? `in ${h}h` : `${h}h ago`;
  const d = Math.floor(h / 24);
  return ahead ? `in ${d}d` : `${d}d ago`;
}

export function LinkedinDashboard({ health, pipeline }: { health: LinkedinHealth | null; pipeline: LinkedinPipelineRow[] }) {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState<string | null>(null);

  async function stop(leadId: string) {
    if (busy) return;
    setBusy(leadId);
    try {
      const r = await fetch("/api/atlas/linkedin/stop", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ leadId }) }).then((x) => x.json());
      if (r.ok) { toast("Sequence stopped", "success"); router.refresh(); }
      else toast(r.error ?? "Failed", "error");
    } catch (e) { toast((e as Error).message, "error"); }
    finally { setBusy(null); }
  }

  const needsSetup = health && !health.cliInstalled; // creds are optional now (manual/SSO login needs none)
  const needsLogin = health && health.ok && !health.loggedIn;

  return (
    <div className="stack" style={{ gap: 16 }}>
      {/* Setup / session banners */}
      {needsSetup && (
        <Card style={{ padding: "12px 14px", borderLeft: "3px solid var(--amber)" }}>
          <div className="row gap-8 fs-13" style={{ alignItems: "flex-start" }}>
            <Terminal size={15} style={{ color: "var(--amber)", marginTop: 2 }} />
            <div>
              <div className="fw-600">Sidecar not ready</div>
              <div className="text-muted fs-12" style={{ marginTop: 3 }}>{health?.message}</div>
            </div>
          </div>
        </Card>
      )}
      {needsLogin && (
        <Card style={{ padding: "12px 14px", borderLeft: "3px solid var(--amber)" }}>
          <div className="row gap-8 fs-13" style={{ alignItems: "flex-start" }}>
            <AlertTriangle size={15} style={{ color: "var(--amber)", marginTop: 2 }} />
            <div>
              <div className="fw-600">Session not logged in</div>
              <div className="text-muted fs-12" style={{ marginTop: 3 }}>
                Start the session owner, then sign in directly in the browser window it opens (email, Google, or passkey) and clear any checkpoint there — no password is stored:
                <div className="mono fs-11" style={{ marginTop: 4 }}>node scripts/linkedin_session.mjs</div>
              </div>
            </div>
          </div>
        </Card>
      )}
      {health?.loggedIn && (
        <Card style={{ padding: "10px 14px", borderLeft: "3px solid var(--positive)" }}>
          <div className="row gap-8 fs-12" style={{ color: "var(--muted)" }}>
            <CheckCircle2 size={13} style={{ color: "var(--positive)" }} /> Session live as <span className="fw-600">{health.self?.full_name}</span> ({health.self?.public_identifier})
          </div>
        </Card>
      )}

      <Card>
        <CardHead title="Outreach pipeline" sub="Connect → acceptance → opener → follow-ups. Each step is paced and capped by the guardrail; a reply hands the lead off." />
        <div className="card-body">
          {pipeline.length === 0 ? (
            <div className="text-muted fs-13" style={{ padding: "24px 0", textAlign: "center" }}>
              No LinkedIn sequences yet. Promote a Tier-A lead with a LinkedIn handle, then have the agent draft + approve its outreach — approved sequences appear here.
            </div>
          ) : (
            <div className="tbl-wrap">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Company</th><th>Handle</th><th>Status</th><th>Step</th><th>Last sent</th><th>Next</th><th>Note</th><th style={{ width: 44 }}></th>
                  </tr>
                </thead>
                <tbody>
                  {pipeline.map((r) => (
                    <tr key={r.leadId}>
                      <td className="fs-13 fw-600">{r.company ?? "—"}</td>
                      <td>{r.handle ? <a className="cell-sub fs-11" href={r.profileUrl ?? `https://www.linkedin.com/in/${r.handle}`} target="_blank" rel="noreferrer">{r.handle} <ExternalLink size={9} /></a> : <span className="cell-sub">—</span>}</td>
                      <td><Pill variant={STATUS_VARIANT[r.status] ?? "muted"}>{r.status.replace(/_/g, " ")}</Pill></td>
                      <td className="mono fs-12">{r.currentStep}/{r.totalSteps}</td>
                      <td className="cell-sub fs-12">{fmtAge(r.lastSentAt)}</td>
                      <td className="cell-sub fs-12">{["completed", "stopped", "failed"].includes(r.status) || !r.nextSendAt ? "—" : fmtAge(r.nextSendAt)}</td>
                      <td className="cell-sub fs-11">{r.lastError ?? ""}</td>
                      <td>
                        {["completed", "stopped", "failed"].includes(r.status) ? null : (
                          <button className="btn btn-ghost btn-icon btn-sm" title="Stop sequence" disabled={!!busy} onClick={() => stop(r.leadId)}>
                            {busy === r.leadId ? <Loader2 size={13} className="spin" /> : <Square size={13} />}
                          </button>
                        )}
                      </td>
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
