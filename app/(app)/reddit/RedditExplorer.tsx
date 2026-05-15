"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Search, ExternalLink, Flame, Target, Hash } from "lucide-react";
import { Pill } from "@/components/ui/primitives";
import type { RedditAnalysis, RedditPost } from "@/lib/db/types";

function fmt(n: number) {
  return n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, "") + "k" : String(n);
}

function PostCard({ p }: { p: RedditPost }) {
  const [open, setOpen] = useState(false);
  const long = (p.body || "").length > 360;
  const body = open || !long ? p.body : p.body.slice(0, 360) + "...";
  return (
    <div className="card" style={{ padding: 14, marginBottom: 10, borderLeft: p.isOutlier ? "3px solid var(--red)" : p.isDemandSignal ? "3px solid var(--accent-strong)" : "3px solid var(--border)" }}>
      <div className="row-between" style={{ marginBottom: 8 }}>
        <div className="row gap-8">
          {p.isOutlier && <span className="pill pill-red" style={{ fontSize: 10 }}><Flame size={11} /> outlier</span>}
          {p.isDemandSignal && <span className="pill pill-accent" style={{ fontSize: 10 }}><Target size={11} /> lead</span>}
          <span className="text-faint fs-12 mono">{p.created?.slice(0, 10)} · u/{p.author}</span>
        </div>
        <a href={p.url} target="_blank" rel="noreferrer" className="row gap-6 fs-12 text-accent"><ExternalLink size={12} /> open</a>
      </div>
      <div className="fs-13 fw-600" style={{ lineHeight: 1.4 }}>{p.title}</div>
      {p.body && <div className="fs-13 text-muted" style={{ whiteSpace: "pre-wrap", lineHeight: 1.55, marginTop: 6 }}>{body}</div>}
      <div className="row gap-12 mono fs-12 text-muted" style={{ marginTop: 10, borderTop: "1px solid var(--border)", paddingTop: 8 }}>
        <span>▲ {fmt(p.upVotes)}</span><span>💬 {fmt(p.comments)}</span>
        <span className="fw-600 text-accent" style={{ marginLeft: "auto" }}>{fmt(p.total)} total</span>
      </div>
      {long && <button className="btn btn-ghost btn-sm" style={{ marginTop: 6 }} onClick={() => setOpen(!open)}>{open ? "Show less" : "Read more"}</button>}
    </div>
  );
}

export function RedditExplorer({ analysis }: { analysis: RedditAnalysis }) {
  const subs = analysis.subreddits;
  const [sub, setSub] = useState(subs[0]?.subreddit ?? "");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "outliers" | "leads">("all");
  const cache = useRef<Record<string, RedditPost[]>>({});
  const [posts, setPosts] = useState<RedditPost[]>([]);
  const [loading, setLoading] = useState(true);

  const cur = useMemo(() => subs.find((c) => c.subreddit === sub) ?? subs[0], [subs, sub]);

  useEffect(() => {
    let on = true;
    if (cache.current[sub]) { setPosts(cache.current[sub]); setLoading(false); return; }
    setLoading(true);
    fetch(`/api/reddit-posts?sub=${encodeURIComponent(sub)}`)
      .then((r) => r.json())
      .then((d) => { if (!on) return; const ps = (d?.posts ?? []) as RedditPost[]; cache.current[sub] = ps; setPosts(ps); setLoading(false); })
      .catch(() => { if (on) { setPosts([]); setLoading(false); } });
    return () => { on = false; };
  }, [sub]);

  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return posts.filter((p) => {
      if (filter === "outliers" && !p.isOutlier) return false;
      if (filter === "leads" && !p.isDemandSignal) return false;
      if (!n) return true;
      return (p.title + " " + (p.body || "")).toLowerCase().includes(n);
    });
  }, [posts, q, filter]);

  if (!cur) return null;

  return (
    <div className="grid" style={{ gridTemplateColumns: "minmax(0,260px) minmax(0,1fr)", gap: 16, alignItems: "start" }}>
      <div className="card" style={{ padding: 8, position: "sticky", top: 12, maxHeight: 720, overflowY: "auto" }}>
        <div className="cell-sub" style={{ padding: "6px 8px" }}>Sorted by median engagement</div>
        {subs.map((c) => {
          const on = c.subreddit === cur.subreddit;
          return (
            <button key={c.subreddit} onClick={() => { setSub(c.subreddit); setQ(""); setFilter("all"); }} className="row-between"
              style={{ width: "100%", textAlign: "left", cursor: "pointer", border: "none", background: on ? "var(--surface-2, rgba(0,0,0,0.04))" : "transparent", borderRadius: 8, padding: "8px 10px", marginBottom: 2 }}>
              <span className="col" style={{ gap: 2, minWidth: 0 }}>
                <span className="fs-13 fw-600" style={{ color: on ? "var(--accent-strong)" : "var(--text)" }}>{c.subreddit}</span>
                <span className="cell-sub" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 170 }}>med {fmt(c.engagement.median)} · {c.demandSignalCount} leads</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="stack" style={{ gap: 14 }}>
        <div className="card card-pad">
          <div className="row-between" style={{ alignItems: "flex-start" }}>
            <div className="col" style={{ gap: 4, minWidth: 0 }}>
              <div className="row gap-8" style={{ alignItems: "center" }}>
                <span className="section-title" style={{ fontSize: 16 }}>{cur.subreddit}</span>
                <span className="badge">{cur.category}</span>
              </div>
              <span className="cell-sub">{cur.members} members</span>
            </div>
            <a href={cur.profileUrl} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm"><ExternalLink size={13} /> Subreddit</a>
          </div>
          <div className="grid" style={{ gridTemplateColumns: "repeat(5, 1fr)", gap: 10, marginTop: 14 }}>
            {[
              { l: "Posts", v: String(cur.postsCollected) },
              { l: "Median eng.", v: fmt(cur.engagement.median) },
              { l: "Top post", v: fmt(cur.engagement.max) },
              { l: "Outliers", v: String(cur.outlierCount) },
              { l: "Demand signals", v: String(cur.demandSignalCount) },
            ].map((s) => (
              <div key={s.l} className="col" style={{ gap: 2 }}>
                <span className="stat-value" style={{ fontSize: 20 }}>{s.v}</span>
                <span className="stat-label">{s.l}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-2" style={{ gap: 14 }}>
          <div className="card card-pad">
            <div className="section-title" style={{ marginBottom: 10 }}>Top hooks (titles, word for word)</div>
            <div className="col" style={{ gap: 8 }}>
              {cur.hooks.slice(0, 8).map((h, i) => (
                <div key={i} className="row gap-8" style={{ alignItems: "flex-start" }}>
                  {h.isOutlier && <Flame size={13} style={{ color: "var(--red)", marginTop: 2, flexShrink: 0 }} />}
                  <span className="fs-13" style={{ minWidth: 0 }}>{h.hook}</span>
                  <span className="mono fs-11 text-faint" style={{ marginLeft: "auto", flexShrink: 0 }}>{fmt(h.total)}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="card card-pad">
            <div className="section-title" style={{ marginBottom: 10 }}>Topic words + buying signals</div>
            <div className="row gap-6 wrap" style={{ marginBottom: 12 }}>
              {cur.topWords.slice(0, 16).map(([w, n]) => (<span key={w} className="badge" title={`${n} posts`}>{w}<span className="text-faint" style={{ marginLeft: 5 }}>{n}</span></span>))}
            </div>
            {cur.signals.length > 0 && <div className="col gap-4">{cur.signals.slice(0, 4).map((s, i) => <div key={i} className="fs-11 text-muted" style={{ fontStyle: "italic" }}>&ldquo;{s}&rdquo;</div>)}</div>}
          </div>
        </div>

        <div className="card card-pad">
          <div className="row-between" style={{ marginBottom: 12 }}>
            <span className="section-title">Posts, word for word ({posts.length})</span>
            <div className="row gap-8">
              {(["all", "outliers", "leads"] as const).map((f) => (
                <button key={f} className={`pill ${filter === f ? (f === "leads" ? "pill-accent" : f === "outliers" ? "pill-red" : "pill-accent") : "pill-muted"}`} style={{ border: "none", cursor: "pointer", textTransform: "capitalize" }} onClick={() => setFilter(f)}>{f}</button>
              ))}
              <div className="searchbox" style={{ width: 200 }}><Search size={14} /><input placeholder="Search posts" value={q} onChange={(e) => setQ(e.target.value)} /></div>
            </div>
          </div>
          <div style={{ maxHeight: 760, overflowY: "auto", paddingRight: 4 }}>
            {loading && <div className="cell-sub">Loading posts...</div>}
            {!loading && shown.length === 0 && <div className="cell-sub">No posts match.</div>}
            {!loading && shown.map((p) => <PostCard key={p.id} p={p} />)}
          </div>
        </div>
      </div>
    </div>
  );
}
