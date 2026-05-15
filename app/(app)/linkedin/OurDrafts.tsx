"use client";

import { useEffect, useState } from "react";
import { Copy, Check, ShieldCheck, CircleCheck, CircleX, Send, Link2, ExternalLink, AlertTriangle } from "lucide-react";
import { Pill } from "@/components/ui/primitives";
import type { LinkedinDrafts, LinkedinDraft } from "@/lib/db/types";

type Status = { configured: boolean; connected: boolean; expired: boolean; authorName?: string; expiresAt?: number };

function CopyBtn({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button className="btn btn-ghost btn-sm" onClick={() => navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1200); })}>
      {done ? <Check size={13} /> : <Copy size={13} />} {done ? "Copied" : "Copy draft"}
    </button>
  );
}

function DraftCard({
  d, status, busy, onApprove, onUnapprove, onPost, error,
}: {
  d: LinkedinDraft; status: Status | null; busy: boolean;
  onApprove: () => void; onUnapprove: () => void; onPost: () => void; error?: string;
}) {
  const proofTone = d.proofConfidence === "high" ? "pos" : "amber";
  const posted = !!d.postedAt;
  const approved = d.status === "approved";
  const canPost = !!status?.connected && approved && !posted && !busy;

  return (
    <div className="card" style={{ padding: 16, marginBottom: 12, borderLeft: `3px solid ${posted ? "var(--positive)" : approved ? "var(--accent-strong)" : "var(--amber)"}` }}>
      <div className="row-between" style={{ marginBottom: 10 }}>
        <div className="row gap-8" style={{ alignItems: "center", flexWrap: "wrap" }}>
          <Pill variant={posted ? "pos" : approved ? "accent" : "amber"}>{posted ? "posted" : approved ? "approved" : "draft"}</Pill>
          <span className="pill pill-muted" style={{ fontSize: 10 }}>{d.laneLabel}</span>
          <span className="cell-sub">grounded in: {d.proofTitle}</span>
          <Pill variant={proofTone}>proof {d.proofConfidence}</Pill>
          {d.proofStatus === "needs-approval" && !posted && <Pill variant="red">claim needs approval</Pill>}
        </div>
        <CopyBtn text={d.body} />
      </div>

      <div className="fs-14 fw-600" style={{ marginBottom: 8, lineHeight: 1.45 }}>{d.hook}</div>
      <div className="fs-13 text-muted" style={{ whiteSpace: "pre-wrap", lineHeight: 1.55 }}>{d.body}</div>

      <div className="grid grid-2 gap-8" style={{ marginTop: 12 }}>
        <div className="row gap-6" style={{ alignItems: "flex-start" }}>
          <CircleCheck size={14} style={{ color: "var(--positive)", marginTop: 2, flexShrink: 0 }} />
          <span className="fs-12"><span className="fw-600">Good fit:</span> {d.goodFit}</span>
        </div>
        <div className="row gap-6" style={{ alignItems: "flex-start" }}>
          <CircleX size={14} style={{ color: "var(--text-faint, #999)", marginTop: 2, flexShrink: 0 }} />
          <span className="fs-12"><span className="fw-600">Not a fit:</span> {d.notAFit}</span>
        </div>
      </div>

      {/* Action row */}
      <div className="row gap-8" style={{ marginTop: 12, borderTop: "1px solid var(--border)", paddingTop: 10, alignItems: "center", flexWrap: "wrap" }}>
        {posted ? (
          <>
            <span className="row gap-6 fs-12 fw-600" style={{ color: "var(--positive)" }}><CircleCheck size={14} /> Posted {d.postedAt?.slice(0, 10)}</span>
            {d.postUrl && <a href={d.postUrl} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm"><ExternalLink size={13} /> View post</a>}
          </>
        ) : (
          <>
            {!approved && <button className="btn btn-sm" disabled={busy} onClick={onApprove}><ShieldCheck size={13} /> Approve for posting</button>}
            {approved && <button className="btn btn-ghost btn-sm" disabled={busy} onClick={onUnapprove}>Unapprove</button>}
            <button className="btn btn-sm" disabled={!canPost} onClick={onPost} title={!status?.connected ? "Connect LinkedIn first" : !approved ? "Approve first" : "Post now"}>
              <Send size={13} /> Post to LinkedIn
            </button>
            {approved && !status?.connected && <span className="cell-sub">Connect LinkedIn above to enable posting.</span>}
          </>
        )}
      </div>
      {error && <div className="row gap-6 fs-12" style={{ color: "var(--red)", marginTop: 8 }}><AlertTriangle size={13} /> {error}</div>}
    </div>
  );
}

export function OurDrafts({ drafts }: { drafts: LinkedinDrafts }) {
  const [list, setList] = useState<LinkedinDraft[]>(drafts.drafts);
  const [status, setStatus] = useState<Status | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/linkedin/status").then((r) => r.json()).then(setStatus).catch(() => setStatus(null));
    const p = new URLSearchParams(window.location.search);
    if (p.get("li") === "connected") setNotice(`Connected to LinkedIn as ${p.get("as") ?? "you"}.`);
    if (p.get("li") === "error") setNotice(`LinkedIn connect failed: ${p.get("reason") ?? "unknown"}.`);
  }, []);

  const setErr = (id: string, msg?: string) => setErrors((e) => ({ ...e, [id]: msg ?? "" }));

  async function call(id: string, url: string, body: object, ok: (d: LinkedinDraft) => void) {
    setBusyId(id);
    setErr(id, "");
    try {
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) { setErr(id, data.error ?? `error ${res.status}`); return; }
      if (data.draft) ok(data.draft);
    } catch (e) {
      setErr(id, (e as Error).message);
    } finally {
      setBusyId(null);
    }
  }

  const replace = (d: LinkedinDraft) => setList((l) => l.map((x) => (x.id === d.id ? d : x)));

  const approve = (id: string) => {
    if (!window.confirm("Approving means you have verified this claim is true and OK to state publicly. Continue?")) return;
    call(id, "/api/linkedin/approve", { draftId: id, approved: true }, replace);
  };
  const unapprove = (id: string) => call(id, "/api/linkedin/approve", { draftId: id, approved: false }, replace);
  const post = (id: string) => {
    if (!window.confirm("Publish this post to your LinkedIn profile now?")) return;
    call(id, "/api/linkedin/post", { draftId: id }, replace);
  };

  return (
    <div>
      {/* connection status */}
      <div className="card" style={{ padding: 12, marginBottom: 14, borderLeft: `3px solid ${status?.connected ? "var(--positive)" : "var(--amber)"}` }}>
        <div className="row-between" style={{ flexWrap: "wrap", gap: 8 }}>
          <div className="row gap-8" style={{ alignItems: "center" }}>
            <Link2 size={15} style={{ color: status?.connected ? "var(--positive)" : "var(--amber)" }} />
            {status == null && <span className="fs-12 text-muted">Checking LinkedIn connection...</span>}
            {status && status.connected && <span className="fs-12"><span className="fw-600">LinkedIn connected</span> as {status.authorName}. Token expires {status.expiresAt ? new Date(status.expiresAt).toISOString().slice(0, 10) : "soon"}.</span>}
            {status && !status.connected && status.configured && <span className="fs-12 text-muted">App configured. Authorize to enable one-click posting.</span>}
            {status && !status.configured && <span className="fs-12 text-muted">Not configured. Drafts are copy-only until you add <span className="mono">.secrets/linkedin.json</span> (see <span className="mono">linkedin.example.json</span>) and restart.</span>}
          </div>
          {status && status.configured && !status.connected && <a className="btn btn-sm" href="/api/linkedin/auth"><Link2 size={13} /> Connect LinkedIn</a>}
          {status && status.connected && <a className="btn btn-ghost btn-sm" href="/api/linkedin/auth">Reconnect</a>}
        </div>
        {notice && <div className="fs-12" style={{ marginTop: 8, color: notice.includes("failed") ? "var(--red)" : "var(--positive)" }}>{notice}</div>}
      </div>

      <div className="card" style={{ padding: 12, marginBottom: 14, borderLeft: "3px solid var(--red)" }}>
        <div className="row gap-8" style={{ alignItems: "flex-start" }}>
          <ShieldCheck size={15} style={{ color: "var(--red)", marginTop: 1, flexShrink: 0 }} />
          <span className="fs-12 text-muted">{drafts.approvalGate}</span>
        </div>
      </div>

      {(list.some((d) => d.day) ? Array.from({ length: 7 }, (_, i) => i + 1) : [null]).map((day) => {
        const dayDrafts = day == null ? list : list.filter((d) => d.day === day);
        if (!dayDrafts.length) return null;
        const date = dayDrafts[0]?.scheduledFor;
        return (
          <div key={day ?? "all"} style={{ marginBottom: 8 }}>
            {day != null && (
              <div className="row gap-8" style={{ alignItems: "center", margin: "16px 0 8px" }}>
                <span className="eyebrow">Day {day}</span>
                {date && <span className="cell-sub">{date}</span>}
                <span className="pill pill-muted" style={{ fontSize: 10 }}>{dayDrafts.length} posts</span>
                <div style={{ flex: 1, height: 1, background: "var(--border)" }} />
              </div>
            )}
            {dayDrafts.map((d) => (
              <DraftCard
                key={d.id} d={d} status={status} busy={busyId === d.id} error={errors[d.id] || undefined}
                onApprove={() => approve(d.id)} onUnapprove={() => unapprove(d.id)} onPost={() => post(d.id)}
              />
            ))}
          </div>
        );
      })}
      <div className="cell-sub" style={{ marginTop: 6 }}><span className="fw-600">Style rules applied:</span> {drafts.styleRules}</div>
    </div>
  );
}
