"use client";

import { useState } from "react";
import { Copy, Check, ShieldCheck, CircleCheck, CircleX, AlertTriangle, Hash } from "lucide-react";
import { Pill } from "@/components/ui/primitives";
import type { XDrafts, XDraft } from "@/lib/db/types";

function CopyBtn({ text, label = "Copy post" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button className="btn btn-ghost btn-sm" onClick={() => navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1200); })}>
      {done ? <Check size={13} /> : <Copy size={13} />} {done ? "Copied" : label}
    </button>
  );
}

function DraftCard({ d, busy, onApprove, onUnapprove, error }: {
  d: XDraft; busy: boolean; onApprove: () => void; onUnapprove: () => void; error?: string;
}) {
  const proofTone = d.proofConfidence === "high" ? "pos" : "amber";
  const approved = d.status === "approved";
  const overLimit = d.format === "single" && d.chars > 280;

  return (
    <div className="card" style={{ padding: 16, marginBottom: 12, borderLeft: `3px solid ${approved ? "var(--accent-strong)" : "var(--amber)"}` }}>
      <div className="row-between" style={{ marginBottom: 10 }}>
        <div className="row gap-8" style={{ alignItems: "center", flexWrap: "wrap" }}>
          <Pill variant={approved ? "accent" : "amber"}>{approved ? "approved" : "draft"}</Pill>
          <span className="pill pill-muted" style={{ fontSize: 10 }}>{d.formatLabel}</span>
          <span className="pill pill-blue" style={{ fontSize: 10 }}>{d.angle}</span>
          <span className="cell-sub">grounded in: {d.proofTitle}</span>
          <Pill variant={proofTone}>proof {d.proofConfidence}</Pill>
          {d.needsApproval && <Pill variant="red">claim needs approval</Pill>}
        </div>
        <CopyBtn text={d.body} />
      </div>

      <div className="fs-14 fw-600" style={{ marginBottom: 8, lineHeight: 1.45 }}>{d.hook}</div>
      <div className="fs-13 text-muted" style={{ whiteSpace: "pre-wrap", lineHeight: 1.55 }}>{d.body}</div>

      <div className="row gap-8 wrap" style={{ marginTop: 10 }}>
        {d.suggestedHashtags.map((t) => (
          <span key={t} className="badge"><Hash size={10} />{t}</span>
        ))}
        <span className={`mono fs-11 ${overLimit ? "text-red" : "text-faint"}`} style={{ marginLeft: "auto", color: overLimit ? "var(--red)" : undefined }}>
          {d.chars} chars{d.format === "single" ? " / 280" : ""}{overLimit ? " — trim for a single tweet" : ""}
        </span>
      </div>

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

      <div className="row gap-8" style={{ marginTop: 12, borderTop: "1px solid var(--border)", paddingTop: 10, alignItems: "center", flexWrap: "wrap" }}>
        {!approved && <button className="btn btn-sm" disabled={busy} onClick={onApprove}><ShieldCheck size={13} /> Approve</button>}
        {approved && <button className="btn btn-ghost btn-sm" disabled={busy} onClick={onUnapprove}>Unapprove</button>}
        <CopyBtn text={d.suggestedHashtags.map((t) => `#${t}`).join(" ")} label="Copy hashtags" />
        {approved && <span className="row gap-6 fs-12 fw-600" style={{ color: "var(--accent-strong)", marginLeft: "auto" }}><CircleCheck size={14} /> Approved — paste into X</span>}
      </div>
      {error && <div className="row gap-6 fs-12" style={{ color: "var(--red)", marginTop: 8 }}><AlertTriangle size={13} /> {error}</div>}
    </div>
  );
}

export function OurXDrafts({ drafts }: { drafts: XDrafts }) {
  const [list, setList] = useState<XDraft[]>(drafts.drafts);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const setErr = (id: string, msg?: string) => setErrors((e) => ({ ...e, [id]: msg ?? "" }));
  const replace = (d: XDraft) => setList((l) => l.map((x) => (x.id === d.id ? d : x)));

  async function call(id: string, approved: boolean) {
    setBusyId(id);
    setErr(id, "");
    try {
      const res = await fetch("/api/x/approve", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ draftId: id, approved }) });
      const data = await res.json();
      if (!res.ok) { setErr(id, data.error ?? `error ${res.status}`); return; }
      if (data.draft) replace(data.draft);
    } catch (e) {
      setErr(id, (e as Error).message);
    } finally {
      setBusyId(null);
    }
  }

  const approve = (id: string) => {
    if (!window.confirm("Approving means you have verified this claim is true and OK to state publicly. Continue?")) return;
    call(id, true);
  };

  return (
    <div>
      <div className="card" style={{ padding: 12, marginBottom: 14, borderLeft: "3px solid var(--red)" }}>
        <div className="row gap-8" style={{ alignItems: "flex-start" }}>
          <ShieldCheck size={15} style={{ color: "var(--red)", marginTop: 1, flexShrink: 0 }} />
          <span className="fs-12 text-muted">{drafts.approvalGate}</span>
        </div>
      </div>

      {list.map((d) => (
        <DraftCard
          key={d.id} d={d} busy={busyId === d.id} error={errors[d.id] || undefined}
          onApprove={() => approve(d.id)} onUnapprove={() => call(d.id, false)}
        />
      ))}
      <div className="cell-sub" style={{ marginTop: 6 }}><span className="fw-600">Style rules applied:</span> {drafts.styleRules}</div>
    </div>
  );
}
