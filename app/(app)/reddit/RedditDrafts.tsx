"use client";

import { useState } from "react";
import { Copy, Check, ShieldCheck, MessageSquare, FileText } from "lucide-react";
import { Pill } from "@/components/ui/primitives";
import type { RedditDrafts as RD, RedditDraft } from "@/lib/db/types";

function CopyBtn({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button className="btn btn-ghost btn-sm" onClick={() => navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1200); })}>
      {done ? <Check size={13} /> : <Copy size={13} />} {done ? "Copied" : "Copy draft"}
    </button>
  );
}

function DraftCard({ d }: { d: RedditDraft }) {
  const proofTone = d.proofConfidence === "high" ? "pos" : "amber";
  return (
    <div className="card" style={{ padding: 16, marginBottom: 12, borderLeft: "3px solid var(--amber)" }}>
      <div className="row-between" style={{ marginBottom: 10 }}>
        <div className="row gap-8" style={{ alignItems: "center", flexWrap: "wrap" }}>
          <Pill variant="amber">draft</Pill>
          <span className="pill pill-muted" style={{ fontSize: 10 }}>{d.kind === "post" ? <><FileText size={10} /> post</> : <><MessageSquare size={10} /> comment</>}</span>
          <span className="pill pill-muted" style={{ fontSize: 10 }}>{d.laneLabel}</span>
          <span className="cell-sub">grounded in: {d.proofTitle}</span>
          <Pill variant={proofTone}>proof {d.proofConfidence}</Pill>
          {d.proofStatus === "needs-approval" && <Pill variant="red">claim needs approval</Pill>}
        </div>
        <CopyBtn text={d.body} />
      </div>
      <div className="fs-14 fw-600" style={{ marginBottom: 8, lineHeight: 1.45 }}>{d.hook}</div>
      <div className="fs-13 text-muted" style={{ whiteSpace: "pre-wrap", lineHeight: 1.55 }}>{d.body}</div>
      <div className="row gap-6" style={{ marginTop: 12, alignItems: "flex-start" }}>
        <span className="fs-12"><span className="fw-600 text-accent">Use when:</span> {d.useWhen}</span>
      </div>
    </div>
  );
}

export function RedditDrafts({ drafts }: { drafts: RD }) {
  return (
    <div>
      <div className="card" style={{ padding: 12, marginBottom: 14, borderLeft: "3px solid var(--red)" }}>
        <div className="row gap-8" style={{ alignItems: "flex-start" }}>
          <ShieldCheck size={15} style={{ color: "var(--red)", marginTop: 1, flexShrink: 0 }} />
          <span className="fs-12 text-muted">{drafts.approvalGate}</span>
        </div>
      </div>
      {drafts.drafts.map((d) => <DraftCard key={d.id} d={d} />)}
      <div className="cell-sub" style={{ marginTop: 6 }}><span className="fw-600">Style rules applied:</span> {drafts.styleRules}</div>
    </div>
  );
}
