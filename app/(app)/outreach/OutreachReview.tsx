"use client";

import { useEffect, useState } from "react";
import { ChevronDown, ChevronRight, Send, Square, RefreshCw, Loader2, Mail, CheckCircle2, Clock } from "lucide-react";
import { Card, Pill } from "@/components/ui/primitives";
import type { PipelineLead, OutreachDraft } from "@/lib/atlas/client";

const STATUS_VARIANT: Record<string, "pos" | "accent" | "amber" | "red" | "blue" | "muted"> = {
  drafts_ready: "accent", preparing: "amber", enriching: "amber", sequence_active: "blue",
  awaiting_reply: "blue", replied: "pos", needs_handoff: "pos", no_contact: "red",
  prep_failed: "red", closed_lost: "muted",
};

function StatusPill({ s }: { s: string | null }) {
  if (!s) return null;
  return <Pill variant={STATUS_VARIANT[s] ?? "muted"}>{s.replace(/_/g, " ")}</Pill>;
}

function whenLabel(d: OutreachDraft) {
  if (d.sentAt) return "sent";
  if (d.sendOffsetDays == null || d.sendOffsetDays === 0) return "sends immediately";
  return `in ${d.sendOffsetDays} day${d.sendOffsetDays === 1 ? "" : "s"}`;
}

export function OutreachReview({ initial, initialError }: { initial: PipelineLead[]; initialError: string | null }) {
  const [pipeline, setPipeline] = useState<PipelineLead[]>(initial);
  const [error, setError] = useState<string | null>(initialError);
  const [open, setOpen] = useState<Set<string>>(new Set(initial.slice(0, 1).map((l) => l.leadId)));
  const [busy, setBusy] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  async function refresh() {
    setRefreshing(true);
    try {
      const r = await fetch("/api/atlas/pipeline").then((x) => x.json());
      if (r.ok) { setPipeline(r.pipeline); setError(null); }
      else setError(r.error);
    } catch (e) { setError((e as Error).message); }
    finally { setRefreshing(false); }
  }

  // Auto-poll while any lead is still preparing (drafts generating).
  useEffect(() => {
    const preparing = pipeline.some((l) => l.outreachStatus === "preparing" || l.outreachStatus === "enriching");
    if (!preparing) return;
    const t = setInterval(refresh, 6000);
    return () => clearInterval(t);
  }, [pipeline]);

  async function act(path: string, leadId: string) {
    setBusy(leadId);
    try {
      const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ leadId }) }).then((x) => x.json());
      if (!r.ok) setError(r.error);
      await refresh();
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(null); }
  }

  function toggle(id: string) {
    setOpen((p) => { const n = new Set(p); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }

  return (
    <>
      <div className="row-between" style={{ marginBottom: 12 }}>
        <div className="card-sub">{pipeline.length} lead(s) in outreach · review drafts, then approve to send</div>
        <button className="btn btn-subtle btn-sm" onClick={refresh} disabled={refreshing}>
          {refreshing ? <Loader2 size={14} className="spin" /> : <RefreshCw size={14} />} Refresh
        </button>
      </div>

      {error && (
        <div className="fs-12" style={{ padding: "8px 12px", borderRadius: 8, marginBottom: 12, background: "var(--red-soft, #fde8e8)", color: "var(--red, #b42318)" }}>{error}</div>
      )}

      {pipeline.length === 0 && !error && (
        <Card>
          <div className="card-body" style={{ textAlign: "center", color: "var(--muted)", padding: "40px 20px" }}>
            <Mail size={28} style={{ opacity: 0.4, marginBottom: 10 }} />
            <div className="fw-600">No leads in outreach yet</div>
            <div className="fs-13" style={{ marginTop: 4 }}>Go to <a href="/leads" style={{ color: "var(--accent-strong)" }}>Leads</a>, select some, and click “Prepare selected”.</div>
          </div>
        </Card>
      )}

      <div className="col gap-10">
        {pipeline.map((l) => {
          const isOpen = open.has(l.leadId);
          const emailDrafts = l.drafts.filter((d) => d.channel === "email").sort((a, b) => a.step - b.step);
          const canSend = l.outreachStatus === "drafts_ready" && !!l.contactEmail;
          const active = l.outreachStatus === "sequence_active" || l.outreachStatus === "awaiting_reply";
          return (
            <Card key={l.leadId} style={{ padding: 0 }}>
              {/* Header */}
              <div className="row-between" style={{ padding: "14px 16px", cursor: "pointer" }} onClick={() => toggle(l.leadId)}>
                <div className="row gap-10" style={{ minWidth: 0 }}>
                  {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                  <div style={{ minWidth: 0 }}>
                    <div className="cell-strong">{l.companyName}</div>
                    <div className="cell-sub">{l.contactName ? `${l.contactName} · ` : ""}{l.contactEmail ?? "no contact email"}</div>
                  </div>
                </div>
                <div className="row gap-8">
                  <Pill variant="muted">{l.tier}</Pill>
                  <StatusPill s={l.outreachStatus} />
                </div>
              </div>

              {isOpen && (
                <div style={{ borderTop: "1px solid var(--border)", padding: "14px 16px" }}>
                  {l.suggestedAsset?.title && (
                    <div className="row gap-8" style={{ marginBottom: 12 }}>
                      <span className="eyebrow">Asset to build</span>
                      <span className="badge">{l.suggestedAsset.title}</span>
                    </div>
                  )}

                  {emailDrafts.length === 0 && (
                    <div className="fs-13" style={{ color: "var(--muted)", padding: "8px 0" }}>
                      {l.outreachStatus === "preparing" || l.outreachStatus === "enriching"
                        ? "Drafts are generating in Atlas…" : "No drafts yet."}
                    </div>
                  )}

                  <div className="col gap-10">
                    {emailDrafts.map((d) => (
                      <div key={d.id} style={{ border: "1px solid var(--border)", borderRadius: 10, padding: "12px 14px", background: "var(--surface-2)" }}>
                        <div className="row-between" style={{ marginBottom: 8 }}>
                          <span className="eyebrow">Step {d.step} · email</span>
                          <span className="row gap-6 fs-11" style={{ color: "var(--muted)" }}>
                            {d.sentAt ? <CheckCircle2 size={12} /> : <Clock size={12} />} {whenLabel(d)}
                          </span>
                        </div>
                        <div className="fw-600 fs-13" style={{ marginBottom: 6 }}>{d.subject || "(no subject)"}</div>
                        <div className="fs-13" style={{ whiteSpace: "pre-wrap", lineHeight: 1.6, color: "var(--text)" }}>{d.body || "(empty)"}</div>
                      </div>
                    ))}
                  </div>

                  {/* Actions */}
                  <div className="row gap-8" style={{ marginTop: 14 }}>
                    {canSend && (
                      <button className="btn btn-accent btn-sm" disabled={busy === l.leadId} onClick={() => act("/api/atlas/approve", l.leadId)}>
                        {busy === l.leadId ? <Loader2 size={14} className="spin" /> : <Send size={14} />} Approve &amp; send
                      </button>
                    )}
                    {active && (
                      <button className="btn btn-ghost btn-sm" disabled={busy === l.leadId} onClick={() => act("/api/atlas/stop", l.leadId)}>
                        {busy === l.leadId ? <Loader2 size={14} className="spin" /> : <Square size={14} />} Stop sequence
                      </button>
                    )}
                    {!l.contactEmail && <span className="fs-12" style={{ color: "var(--amber)" }}>No contact email — enrich in Atlas before sending.</span>}
                  </div>
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </>
  );
}
