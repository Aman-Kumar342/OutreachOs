"use client";

import { useEffect, useRef, useState } from "react";
import { Flame, ExternalLink, ChevronRight, Target } from "lucide-react";
import { Pill } from "@/components/ui/primitives";
import type { RedditSubreddit, RedditPost } from "@/lib/db/types";

function fmt(n: number) {
  return n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, "") + "k" : String(n);
}

export function RedditLeaderboardPanel({ subreddits, maxMedian }: { subreddits: RedditSubreddit[]; maxMedian: number }) {
  const [active, setActive] = useState<RedditSubreddit | null>(null);
  const cache = useRef<Record<string, RedditPost[]>>({});
  const [posts, setPosts] = useState<RedditPost[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!active) return;
    const sub = active.subreddit;
    let on = true;
    if (cache.current[sub]) { setPosts(cache.current[sub]); setLoading(false); return; }
    setLoading(true); setPosts([]);
    fetch(`/api/reddit-posts?sub=${encodeURIComponent(sub)}`)
      .then((r) => r.json())
      .then((d) => { if (!on) return; const ps = (d?.posts ?? []) as RedditPost[]; cache.current[sub] = ps; setPosts(ps); setLoading(false); })
      .catch(() => { if (on) { setPosts([]); setLoading(false); } });
    return () => { on = false; };
  }, [active]);

  const best = posts.slice(0, 8);

  return (
    <>
      <div className="card-body" style={{ paddingTop: 6, maxHeight: 560, overflowY: "auto" }}>
        {subreddits.map((c) => (
          <button key={c.subreddit} onClick={() => setActive(c)} className="lb-row"
            style={{ display: "block", width: "100%", textAlign: "left", border: "none", background: "transparent", cursor: "pointer", padding: "9px 0", borderBottom: "1px solid var(--border)" }}>
            <div className="row-between" style={{ marginBottom: 6 }}>
              <span className="fs-13 fw-600 row gap-6">{c.subreddit}
                {c.demandSignalCount > 0 && <span className="pill pill-accent" style={{ fontSize: 9 }}>{c.demandSignalCount} leads</span>}
              </span>
              <span className="row gap-6" style={{ alignItems: "center" }}>
                <span className="mono fs-12 text-muted">med {fmt(c.engagement.median)} · max {fmt(c.engagement.max)}</span>
                <ChevronRight size={14} className="text-faint" />
              </span>
            </div>
            <div className="progress"><div className="progress-fill" style={{ width: `${Math.min(100, (c.engagement.median / maxMedian) * 100)}%` }} /></div>
            <div className="cell-sub" style={{ marginTop: 5 }}>{c.category} · {c.members} members · {c.outlierCount} outliers</div>
          </button>
        ))}
      </div>

      {active && <div className="drawer-overlay" onClick={() => setActive(null)} />}
      {active && (
        <div className="drawer" role="dialog" aria-modal="true">
          <div className="drawer-head">
            <div>
              <div className="card-title">{active.subreddit}</div>
              <div className="card-sub">{active.category} · {active.members} members</div>
            </div>
            <button className="btn btn-icon btn-subtle" onClick={() => setActive(null)} aria-label="Close">✕</button>
          </div>
          <div className="drawer-body">
            <div className="stack" style={{ gap: 14 }}>
              <div className="row gap-8 wrap">
                <a href={active.profileUrl} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm"><ExternalLink size={13} /> Open subreddit</a>
                {active.demandSignalCount > 0 && <Pill variant="accent"><Target size={11} /> {active.demandSignalCount} demand signals</Pill>}
              </div>
              <div className="grid" style={{ gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
                {[
                  { l: "Median eng.", v: fmt(active.engagement.median) },
                  { l: "Top post", v: fmt(active.engagement.max) },
                  { l: "Outliers", v: String(active.outlierCount) },
                  { l: "Demand signals", v: String(active.demandSignalCount) },
                  { l: "Posts", v: String(active.postsCollected) },
                  { l: "Members", v: active.members },
                ].map((s) => (
                  <div key={s.l} className="col" style={{ gap: 2 }}>
                    <span className="stat-value" style={{ fontSize: 19 }}>{s.v}</span>
                    <span className="stat-label">{s.l}</span>
                  </div>
                ))}
              </div>
              {active.signals.length > 0 && (
                <div>
                  <div className="section-title" style={{ marginBottom: 8 }}>Buying-signal phrases to watch here</div>
                  <div className="col gap-6">
                    {active.signals.map((s, i) => <div key={i} className="fs-12 text-muted" style={{ fontStyle: "italic" }}>&ldquo;{s}&rdquo;</div>)}
                  </div>
                </div>
              )}
              <div>
                <div className="section-title" style={{ marginBottom: 8 }}>Top posts</div>
                {loading && <div className="cell-sub">Loading posts...</div>}
                {!loading && best.map((p) => (
                  <div key={p.id} className="card" style={{ padding: 12, marginBottom: 10, borderLeft: p.isOutlier ? "3px solid var(--red)" : p.isDemandSignal ? "3px solid var(--accent-strong)" : "3px solid var(--border)" }}>
                    <div className="row-between" style={{ marginBottom: 6 }}>
                      <div className="row gap-8" style={{ alignItems: "center" }}>
                        {p.isOutlier && <span className="pill pill-red" style={{ fontSize: 10 }}><Flame size={10} /> outlier</span>}
                        {p.isDemandSignal && <span className="pill pill-accent" style={{ fontSize: 10 }}><Target size={10} /> lead</span>}
                      </div>
                      <span className="mono fs-12 text-accent fw-600">▲ {fmt(p.upVotes)} · 💬 {fmt(p.comments)}</span>
                    </div>
                    <div className="fs-13 fw-600" style={{ lineHeight: 1.4 }}>{p.title}</div>
                    {p.body && <div className="fs-12 text-muted" style={{ whiteSpace: "pre-wrap", lineHeight: 1.45, marginTop: 4 }}>{p.body.length > 240 ? p.body.slice(0, 240) + "..." : p.body}</div>}
                    <a href={p.url} target="_blank" rel="noreferrer" className="row gap-4 text-accent fs-11" style={{ marginTop: 8 }}><ExternalLink size={11} /> open thread</a>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
