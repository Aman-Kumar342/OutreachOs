"use client";

import { useEffect, useRef, useState } from "react";
import { TrendingUp, Flame, ExternalLink, ChevronRight } from "lucide-react";
import { Pill } from "@/components/ui/primitives";
import type { TwitterCreator, TwitterPost } from "@/lib/db/types";

function fmt(n: number) {
  return n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, "") + "k" : String(n);
}

function Eng({ p }: { p: TwitterPost }) {
  return (
    <span className="mono fs-11 text-faint">♥ {fmt(p.likes)} · 🔁 {fmt(p.retweets)} · 💬 {fmt(p.replies)} · ❝ {fmt(p.quotes)} · 👁 {fmt(p.views)}</span>
  );
}

export function TwitterLeaderboardPanel({ creators, maxMedian }: { creators: TwitterCreator[]; maxMedian: number }) {
  const [active, setActive] = useState<TwitterCreator | null>(null);
  const cache = useRef<Record<string, TwitterPost[]>>({});
  const [posts, setPosts] = useState<TwitterPost[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!active) return;
    const h = active.handle;
    let on = true;
    if (cache.current[h]) { setPosts(cache.current[h]); setLoading(false); return; }
    setLoading(true); setPosts([]);
    fetch(`/api/twitter-posts?handle=${encodeURIComponent(h)}`)
      .then((r) => r.json())
      .then((d) => { if (!on) return; const ps = (d?.posts ?? []) as TwitterPost[]; cache.current[h] = ps; setPosts(ps); setLoading(false); })
      .catch(() => { if (on) { setPosts([]); setLoading(false); } });
    return () => { on = false; };
  }, [active]);

  const best = posts.slice(0, 8);

  return (
    <>
      <div className="card-body" style={{ paddingTop: 6, maxHeight: 560, overflowY: "auto" }}>
        {creators.map((c) => (
          <button key={c.handle} onClick={() => setActive(c)} className="lb-row"
            style={{ display: "block", width: "100%", textAlign: "left", border: "none", background: "transparent", cursor: "pointer", padding: "9px 0", borderBottom: "1px solid var(--border)" }}>
            <div className="row-between" style={{ marginBottom: 6 }}>
              <span className="fs-13 fw-600 row gap-6">{c.name} {c.growth.rising && <TrendingUp size={12} style={{ color: "var(--positive)" }} />}</span>
              <span className="row gap-6" style={{ alignItems: "center" }}>
                <span className="mono fs-12 text-muted">med {fmt(c.engagement.median)} · max {fmt(c.engagement.max)}</span>
                <ChevronRight size={14} className="text-faint" />
              </span>
            </div>
            <div className="progress"><div className="progress-fill" style={{ width: `${Math.min(100, (c.engagement.median / maxMedian) * 100)}%` }} /></div>
            <div className="cell-sub" style={{ marginTop: 5 }}>@{c.handle} · {c.outlierCount} outliers · {c.cadencePerWeek ?? "?"}/wk · {c.originalCount} tweets</div>
          </button>
        ))}
      </div>

      {active && (
        <div className="drawer-overlay" onClick={() => setActive(null)} />
      )}
      {active && (
        <div className="drawer" role="dialog" aria-modal="true">
          <div className="drawer-head">
            <div>
              <div className="card-title">{active.name} <span className="text-faint fs-12">@{active.handle}</span></div>
              {active.headline && <div className="card-sub" style={{ maxWidth: 420 }}>{active.headline}</div>}
            </div>
            <button className="btn btn-icon btn-subtle" onClick={() => setActive(null)} aria-label="Close">✕</button>
          </div>
          <div className="drawer-body">
            <div className="stack" style={{ gap: 14 }}>
              <div className="row gap-8 wrap">
                {active.growth.rising && <Pill variant="pos"><TrendingUp size={11} /> rising</Pill>}
                <span className="badge">{active.category}</span>
                {active.followers != null && <span className="badge">{fmt(active.followers)} followers</span>}
                <a href={active.profileUrl} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm"><ExternalLink size={13} /> Profile</a>
              </div>
              <div className="grid" style={{ gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
                {[
                  { l: "Median eng.", v: fmt(active.engagement.median) },
                  { l: "Mean eng.", v: fmt(active.engagement.mean) },
                  { l: "Best tweet", v: fmt(active.engagement.max) },
                  { l: "Median views", v: fmt(active.viewsMedian) },
                  { l: "Outliers", v: String(active.outlierCount) },
                  { l: "Tweets / week", v: active.cadencePerWeek != null ? String(active.cadencePerWeek) : "n/a" },
                ].map((s) => (
                  <div key={s.l} className="col" style={{ gap: 2 }}>
                    <span className="stat-value" style={{ fontSize: 20 }}>{s.v}</span>
                    <span className="stat-label">{s.l}</span>
                  </div>
                ))}
              </div>
              {active.growth.trendMultiple != null && (
                <div className="cell-sub">Recent tweets run {active.growth.trendMultiple}x their early-window average ({fmt(active.growth.oldAvg)} then {fmt(active.growth.newAvg)} now).</div>
              )}
              <div>
                <div className="section-title" style={{ marginBottom: 8 }}>Best performing tweets</div>
                {loading && <div className="cell-sub">Loading tweets...</div>}
                {!loading && best.map((p) => (
                  <div key={p.id} className="card" style={{ padding: 12, marginBottom: 10, borderLeft: p.isOutlier ? "3px solid var(--red)" : "3px solid var(--border)" }}>
                    <div className="row-between" style={{ marginBottom: 6 }}>
                      <div className="row gap-8" style={{ alignItems: "center" }}>
                        {p.isOutlier && <span className="pill pill-red" style={{ fontSize: 10 }}><Flame size={10} /> outlier</span>}
                        <span className="text-faint fs-12 mono">{p.date?.slice(0, 16)}</span>
                      </div>
                      <span className="mono fs-12 text-accent fw-600">{fmt(p.total)} eng.</span>
                    </div>
                    <div className="fs-13" style={{ whiteSpace: "pre-wrap", lineHeight: 1.5 }}>{p.text.length > 320 ? p.text.slice(0, 320) + "..." : p.text}</div>
                    <div className="row-between" style={{ marginTop: 8, borderTop: "1px solid var(--border)", paddingTop: 8 }}>
                      <Eng p={p} />
                      <a href={p.url} target="_blank" rel="noreferrer" className="row gap-4 text-accent fs-11"><ExternalLink size={11} /> open</a>
                    </div>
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
