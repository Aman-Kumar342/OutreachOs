"use client";

import { useState } from "react";
import { Copy, Check, ShieldCheck, CircleCheck, CircleX, Flame, ExternalLink } from "lucide-react";
import { Pill } from "@/components/ui/primitives";
import type { TwitterDrafts as TD, TwitterDraft } from "@/lib/db/types";

function CopyBtn({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button className="btn btn-ghost btn-sm" onClick={() => navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1200); })}>
      {done ? <Check size={13} /> : <Copy size={13} />} {done ? "Copied" : "Copy draft"}
    </button>
  );
}

function DraftCard({ d }: { d: TwitterDraft }) {
  const proofTone = d.proofConfidence === "high" ? "pos" : "amber";
  const m = d.modeledOn;
  return (
    <div className="card" style={{ padding: 16, marginBottom: 12, borderLeft: "3px solid var(--amber)" }}>
      <div className="row-between" style={{ marginBottom: 10 }}>
        <div className="row gap-8" style={{ alignItems: "center", flexWrap: "wrap" }}>
          <Pill variant="amber">draft</Pill>
          <span className="pill pill-muted" style={{ fontSize: 10 }}>{d.archetypeLabel || d.laneLabel}</span>
          <span className="cell-sub">grounded in: {d.proofTitle}</span>
          <Pill variant={proofTone}>proof {d.proofConfidence}</Pill>
          {d.proofStatus === "needs-approval" && <Pill variant="red">claim needs approval</Pill>}
        </div>
        <CopyBtn text={d.body} />
      </div>
      <div className="fs-14 fw-600" style={{ marginBottom: 8, lineHeight: 1.45 }}>{d.hook}</div>
      <div className="fs-13 text-muted" style={{ whiteSpace: "pre-wrap", lineHeight: 1.55 }}>{d.body}</div>

      {/* What real outlier this is patterned on — makes "based on outliers" traceable. */}
      {m && (
        <div className="card" style={{ padding: 10, marginTop: 12, background: "var(--surface-2, transparent)", borderLeft: "3px solid var(--red)" }}>
          <div className="row gap-6 wrap" style={{ alignItems: "center", marginBottom: 4 }}>
            <Flame size={13} style={{ color: "var(--red)", flexShrink: 0 }} />
            <span className="fs-12 fw-600">Modeled on a real outlier</span>
            {m.multipleOfMedian != null && <span className="pill pill-red mono" style={{ fontSize: 10 }}>{m.multipleOfMedian}x median</span>}
            <span className="cell-sub">{m.outliersInSet} {m.archetypeLabel.toLowerCase()} outliers in the peer set</span>
          </div>
          <div className="cell-sub" style={{ marginBottom: 4 }}>@{m.handle}: &ldquo;{m.snippet}{m.snippet.length >= 120 ? "…" : ""}&rdquo;</div>
          <a href={m.url} target="_blank" rel="noreferrer" className="row gap-4 text-accent fs-11"><ExternalLink size={11} /> see the original</a>
        </div>
      )}

      <div className="grid grid-2 gap-8" style={{ marginTop: 12 }}>
        <div className="row gap-6" style={{ alignItems: "flex-start" }}><CircleCheck size={14} style={{ color: "var(--positive)", marginTop: 2, flexShrink: 0 }} /><span className="fs-12"><span className="fw-600">Good fit:</span> {d.goodFit}</span></div>
        <div className="row gap-6" style={{ alignItems: "flex-start" }}><CircleX size={14} style={{ color: "var(--text-faint, #999)", marginTop: 2, flexShrink: 0 }} /><span className="fs-12"><span className="fw-600">Not a fit:</span> {d.notAFit}</span></div>
      </div>
      {d.suggestedHashtags?.length > 0 && (
        <div className="row gap-6 wrap" style={{ marginTop: 10 }}>
          {d.suggestedHashtags.map((h) => <span key={h} className="pill pill-muted" style={{ fontSize: 10 }}>#{h}</span>)}
          {typeof d.chars === "number" && <span className="cell-sub mono" style={{ marginLeft: "auto" }}>{d.chars} chars</span>}
        </div>
      )}
    </div>
  );
}

export function TwitterDrafts({ drafts }: { drafts: TD }) {
  return (
    <div>
      <div className="card" style={{ padding: 12, marginBottom: 14, borderLeft: "3px solid var(--red)" }}>
        <div className="row gap-8" style={{ alignItems: "flex-start" }}>
          <ShieldCheck size={15} style={{ color: "var(--red)", marginTop: 1, flexShrink: 0 }} />
          <span className="fs-12 text-muted">{drafts.approvalGate}</span>
        </div>
      </div>
      {(drafts.drafts.some((d) => d.day) ? Array.from({ length: 7 }, (_, i) => i + 1) : [null]).map((day) => {
        const dayDrafts = day == null ? drafts.drafts : drafts.drafts.filter((d) => d.day === day);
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
            {dayDrafts.map((d) => <DraftCard key={d.id} d={d} />)}
          </div>
        );
      })}
      <div className="cell-sub" style={{ marginTop: 6 }}><span className="fw-600">Style rules applied:</span> {drafts.styleRules}</div>
    </div>
  );
}
