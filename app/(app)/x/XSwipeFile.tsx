"use client";

import { useMemo, useState } from "react";
import { Copy, Check, ExternalLink, Flame, Lightbulb } from "lucide-react";
import type { XSwipeFile as XSwipeFileType, XSwipeEntry } from "@/lib/db/types";

function fmt(n: number) {
  return n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, "") + "k" : String(n);
}

function CopyBtn({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      className="btn btn-ghost btn-sm"
      onClick={() => {
        navigator.clipboard?.writeText(text).then(() => {
          setDone(true);
          setTimeout(() => setDone(false), 1200);
        });
      }}
    >
      {done ? <Check size={13} /> : <Copy size={13} />} {done ? "Copied" : "Copy"}
    </button>
  );
}

function Entry({ e, label }: { e: XSwipeEntry; label: string }) {
  const [open, setOpen] = useState(false);
  const long = e.content.length > 360;
  const body = open || !long ? e.content : e.content.slice(0, 360) + "...";
  return (
    <div className="card" style={{ padding: 14, marginBottom: 10, borderLeft: "3px solid var(--red)" }}>
      <div className="row-between" style={{ marginBottom: 8 }}>
        <div className="row gap-8" style={{ alignItems: "center" }}>
          <span className="mono fs-12 text-faint">#{e.rank}</span>
          <span className="pill pill-muted" style={{ fontSize: 10 }}>{label}</span>
          <span className="fs-12 fw-600">{e.creator}</span>
          <span className="cell-sub mono">{e.handle}</span>
        </div>
        <div className="row gap-10 mono fs-12">
          <span className="text-accent fw-600">{fmt(e.total)}</span>
          {e.multipleOfMedian != null && <span className="pill pill-red" style={{ fontSize: 10 }}><Flame size={10} /> {e.multipleOfMedian}x median</span>}
        </div>
      </div>
      <div className="fs-13 fw-600" style={{ marginBottom: 8, lineHeight: 1.45 }}>{e.hook}</div>
      <div className="fs-13 text-muted" style={{ whiteSpace: "pre-wrap", lineHeight: 1.5 }}>{body}</div>
      <div className="row gap-8" style={{ marginTop: 10, borderTop: "1px solid var(--border)", paddingTop: 8 }}>
        <span className="mono fs-11 text-faint">♥ {fmt(e.likes)} · 💬 {fmt(e.replies)} · ↻ {fmt(e.reposts)} · {e.date}</span>
        <div className="row gap-6" style={{ marginLeft: "auto" }}>
          <CopyBtn text={e.content} />
          <a href={e.url} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm"><ExternalLink size={13} /> open</a>
        </div>
      </div>
      {long && (
        <button className="btn btn-ghost btn-sm" style={{ marginTop: 6 }} onClick={() => setOpen(!open)}>
          {open ? "Show less" : "Read full post"}
        </button>
      )}
    </div>
  );
}

export function XSwipeFile({ swipe }: { swipe: XSwipeFileType }) {
  const [arch, setArch] = useState<string>("all");
  const entries = useMemo(
    () => (arch === "all" ? swipe.entries : swipe.entries.filter((e) => e.archetype === arch)),
    [swipe, arch]
  );
  const active = arch !== "all" ? swipe.archetypes[arch] : null;

  return (
    <div>
      <div className="row gap-6 wrap" style={{ marginBottom: 14 }}>
        <button className={`pill ${arch === "all" ? "pill-accent" : "pill-muted"}`} style={{ border: "none", cursor: "pointer" }} onClick={() => setArch("all")}>
          All · {swipe.totalOutliers}
        </button>
        {swipe.byArchetype.map(([k, n]) => (
          <button key={k} className={`pill ${arch === k ? "pill-accent" : "pill-muted"}`} style={{ border: "none", cursor: "pointer" }} onClick={() => setArch(k)}>
            {swipe.archetypes[k]?.label ?? k} · {n}
          </button>
        ))}
      </div>

      {active && (
        <div className="card" style={{ padding: 14, marginBottom: 14, background: "var(--surface-2, rgba(0,0,0,0.02))" }}>
          <div className="row gap-8" style={{ marginBottom: 6 }}>
            <span className="stat-ico accent"><Lightbulb size={14} /></span>
            <span className="section-title">{active.label}</span>
          </div>
          <div className="fs-13 text-muted" style={{ marginBottom: 6 }}><span className="fw-600">Why it works:</span> {active.why}</div>
          <div className="fs-13"><span className="fw-600 text-accent">Adapt for us:</span> {active.adaptForUs}</div>
        </div>
      )}

      <div style={{ maxHeight: 760, overflowY: "auto", paddingRight: 4 }}>
        {entries.map((e) => (
          <Entry key={e.url} e={e} label={swipe.archetypes[e.archetype]?.label ?? e.archetype} />
        ))}
      </div>
    </div>
  );
}
