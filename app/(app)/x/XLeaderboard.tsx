"use client";

import { useEffect, useRef, useState } from "react";
import { TrendingUp, Flame, ExternalLink, ChevronRight, BadgeCheck } from "lucide-react";
import { Pill } from "@/components/ui/primitives";
import { Drawer } from "@/components/ui/Drawer";
import { TopicMix } from "./TopicMix";
import type { XCreator, XPost } from "@/lib/db/types";

function fmt(n: number) {
  return n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, "") + "k" : String(n);
}

export function XLeaderboard({ creators, maxMedian }: { creators: XCreator[]; maxMedian: number }) {
  const [active, setActive] = useState<XCreator | null>(null);
  const cache = useRef<Record<string, XPost[]>>({});
  const [posts, setPosts] = useState<XPost[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!active) return;
    const slug = active.slug;
    let on = true;
    if (cache.current[slug]) { setPosts(cache.current[slug]); setLoading(false); return; }
    setLoading(true);
    setPosts([]);
    fetch(`/api/x-posts?slug=${encodeURIComponent(slug)}`)
      .then((r) => r.json())
      .then((d) => { if (!on) return; const ps = (d?.posts ?? []) as XPost[]; cache.current[slug] = ps; setPosts(ps); setLoading(false); })
      .catch(() => { if (on) { setPosts([]); setLoading(false); } });
    return () => { on = false; };
  }, [active]);

  const best = posts.slice(0, 8);

  return (
    <>
      <div className="card-body" style={{ paddingTop: 6 }}>
        {creators.map((c) => (
          <button
            key={c.slug}
            onClick={() => setActive(c)}
            className="lb-row"
            style={{ display: "block", width: "100%", textAlign: "left", border: "none", background: "transparent", cursor: "pointer", padding: "9px 0", borderBottom: "1px solid var(--border)" }}
          >
            <div className="row-between" style={{ marginBottom: 6 }}>
              <span className="fs-13 fw-600 row gap-6">
                {c.name}
                {c.verified && <BadgeCheck size={12} style={{ color: "var(--accent-strong)" }} />}
                {c.growth.rising && <TrendingUp size={12} style={{ color: "var(--positive)" }} />}
                <span className="cell-sub mono">{c.handle}</span>
              </span>
              <span className="row gap-6" style={{ alignItems: "center" }}>
                <span className="mono fs-12 text-muted">med {fmt(c.engagement.median)} · max {fmt(c.engagement.max)}</span>
                <ChevronRight size={14} className="text-faint" />
              </span>
            </div>
            <div className="progress"><div className="progress-fill" style={{ width: `${(c.engagement.median / maxMedian) * 100}%` }} /></div>
            <div className="cell-sub" style={{ marginTop: 5 }}>{fmt(c.followers)} followers · {c.outlierCount} outliers · {c.cadencePerWeek ?? "?"} posts/wk</div>
          </button>
        ))}
      </div>

      <Drawer open={!!active} onClose={() => setActive(null)} title={active?.name ?? ""} sub={active?.handle ?? undefined}>
        {active && (
          <div className="stack" style={{ gap: 14 }}>
            <div className="row gap-8 wrap">
              {active.verified && <Pill variant="accent"><BadgeCheck size={11} /> verified</Pill>}
              {active.growth.rising && <Pill variant="pos"><TrendingUp size={11} /> rising</Pill>}
              <a href={active.profileUrl} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm"><ExternalLink size={13} /> Profile</a>
            </div>
            {active.bio && <div className="cell-sub">{active.bio}</div>}

            <div className="grid" style={{ gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
              {[
                { l: "Followers", v: fmt(active.followers) },
                { l: "Median eng.", v: fmt(active.engagement.median) },
                { l: "Best post", v: fmt(active.engagement.max) },
                { l: "Outliers", v: String(active.outlierCount) },
                { l: "Posts", v: String(active.originalCount) },
                { l: "Posts / week", v: active.cadencePerWeek != null ? String(active.cadencePerWeek) : "n/a" },
              ].map((s) => (
                <div key={s.l} className="col" style={{ gap: 2 }}>
                  <span className="stat-value" style={{ fontSize: 20 }}>{s.v}</span>
                  <span className="stat-label">{s.l}</span>
                </div>
              ))}
            </div>

            <div>
              <div className="section-title" style={{ marginBottom: 8 }}>What they post about</div>
              <TopicMix mix={active.topicMix} />
            </div>

            {active.growth.trendMultiple != null && (
              <div className="cell-sub">
                Recent posts run {active.growth.trendMultiple}x their early-window average ({fmt(active.growth.oldAvg)} then {fmt(active.growth.newAvg)} now).
                {active.dateRange && ` Window: ${active.dateRange.from} to ${active.dateRange.to}.`}
              </div>
            )}

            <div>
              <div className="section-title" style={{ marginBottom: 8 }}>Best performing posts</div>
              {loading && <div className="cell-sub">Loading posts...</div>}
              {!loading && best.length === 0 && <div className="cell-sub">No posts found.</div>}
              {!loading && best.map((p) => (
                <div key={p.id} className="card" style={{ padding: 12, marginBottom: 10, borderLeft: p.isOutlier ? "3px solid var(--red)" : "3px solid var(--border)" }}>
                  <div className="row-between" style={{ marginBottom: 6 }}>
                    <div className="row gap-8" style={{ alignItems: "center" }}>
                      {p.isOutlier && <span className="pill pill-red" style={{ fontSize: 10 }}><Flame size={10} /> outlier</span>}
                      <span className="pill pill-muted" style={{ fontSize: 10 }}>{p.topic}</span>
                      <span className="text-faint fs-12 mono">{p.date}</span>
                    </div>
                    <span className="mono fs-12 text-accent fw-600">{fmt(p.total)} eng.</span>
                  </div>
                  <div className="fs-13" style={{ whiteSpace: "pre-wrap", lineHeight: 1.5 }}>
                    {p.content.length > 320 ? p.content.slice(0, 320) + "..." : p.content}
                  </div>
                  <div className="row gap-12 mono fs-11 text-faint" style={{ marginTop: 8, borderTop: "1px solid var(--border)", paddingTop: 8 }}>
                    <span>♥ {fmt(p.likes)}</span><span>💬 {fmt(p.replies)}</span><span>↻ {fmt(p.reposts)}</span><span>🔖 {fmt(p.bookmarks)}</span>
                    <a href={p.url} target="_blank" rel="noreferrer" className="row gap-4 text-accent" style={{ marginLeft: "auto" }}><ExternalLink size={11} /> open</a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Drawer>
    </>
  );
}
