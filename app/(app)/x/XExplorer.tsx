"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Search, ExternalLink, Flame, TrendingUp, Hash, BadgeCheck } from "lucide-react";
import { Pill } from "@/components/ui/primitives";
import { TopicMix } from "./TopicMix";
import type { XAnalysis, XPost } from "@/lib/db/types";

function fmt(n: number) {
  return n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, "") + "k" : String(n);
}

function PostCard({ p }: { p: XPost }) {
  const [open, setOpen] = useState(false);
  const long = p.content.length > 460;
  const body = open || !long ? p.content : p.content.slice(0, 460) + "...";
  return (
    <div className="card" style={{ padding: 14, marginBottom: 10, borderLeft: p.isOutlier ? "3px solid var(--red)" : "3px solid var(--border)" }}>
      <div className="row-between" style={{ marginBottom: 8 }}>
        <div className="row gap-8">
          {p.isOutlier && <span className="pill pill-red" style={{ fontSize: 10 }}><Flame size={11} /> outlier</span>}
          <span className="pill pill-muted" style={{ fontSize: 10 }}>{p.topic}</span>
          <span className="text-faint fs-12 mono">{p.date}</span>
        </div>
        <a href={p.url} target="_blank" rel="noreferrer" className="row gap-6 fs-12 text-accent">
          <ExternalLink size={12} /> open
        </a>
      </div>
      <div className="fs-13" style={{ whiteSpace: "pre-wrap", lineHeight: 1.55 }}>{body}</div>
      {long && (
        <button className="btn btn-ghost btn-sm" style={{ marginTop: 8 }} onClick={() => setOpen(!open)}>
          {open ? "Show less" : "Read full post"}
        </button>
      )}
      <div className="row gap-12 mono fs-12 text-muted" style={{ marginTop: 10, borderTop: "1px solid var(--border)", paddingTop: 8 }}>
        <span>♥ {fmt(p.likes)}</span>
        <span>💬 {fmt(p.replies)}</span>
        <span>↻ {fmt(p.reposts)}</span>
        <span>🔖 {fmt(p.bookmarks)}</span>
        <span className="fw-600 text-accent" style={{ marginLeft: "auto" }}>{fmt(p.total)} eng.</span>
      </div>
    </div>
  );
}

export function XExplorer({ analysis }: { analysis: XAnalysis }) {
  const creators = analysis.creators;
  const [slug, setSlug] = useState(creators[0]?.slug ?? "");
  const [q, setQ] = useState("");
  const [onlyOutliers, setOnlyOutliers] = useState(false);

  const cache = useRef<Record<string, XPost[]>>({});
  const [creatorPosts, setCreatorPosts] = useState<XPost[]>([]);
  const [loading, setLoading] = useState(true);

  const creator = useMemo(() => creators.find((c) => c.slug === slug) ?? creators[0], [creators, slug]);

  useEffect(() => {
    let active = true;
    if (cache.current[slug]) { setCreatorPosts(cache.current[slug]); setLoading(false); return; }
    setLoading(true);
    fetch(`/api/x-posts?slug=${encodeURIComponent(slug)}`)
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        const ps = (d?.posts ?? []) as XPost[];
        cache.current[slug] = ps;
        setCreatorPosts(ps);
        setLoading(false);
      })
      .catch(() => { if (active) { setCreatorPosts([]); setLoading(false); } });
    return () => { active = false; };
  }, [slug]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return creatorPosts.filter((p) => {
      if (onlyOutliers && !p.isOutlier) return false;
      if (!needle) return true;
      return p.content.toLowerCase().includes(needle);
    });
  }, [creatorPosts, q, onlyOutliers]);

  if (!creator) return null;

  return (
    <div className="grid" style={{ gridTemplateColumns: "minmax(0,260px) minmax(0,1fr)", gap: 16, alignItems: "start" }}>
      {/* Creator rail */}
      <div className="card" style={{ padding: 8, position: "sticky", top: 12 }}>
        <div className="cell-sub" style={{ padding: "6px 8px" }}>Sorted by median engagement</div>
        {creators.map((c) => {
          const on = c.slug === creator.slug;
          return (
            <button
              key={c.slug}
              onClick={() => { setSlug(c.slug); setQ(""); setOnlyOutliers(false); }}
              className="row-between"
              style={{
                width: "100%", textAlign: "left", cursor: "pointer", border: "none",
                background: on ? "var(--surface-2, rgba(0,0,0,0.04))" : "transparent",
                borderRadius: 8, padding: "8px 10px", marginBottom: 2,
              }}
            >
              <span className="col" style={{ gap: 2, minWidth: 0 }}>
                <span className="fs-13 fw-600 row gap-4" style={{ color: on ? "var(--accent-strong)" : "var(--text)" }}>
                  {c.name}{c.verified && <BadgeCheck size={11} style={{ color: "var(--accent-strong)" }} />}
                </span>
                <span className="cell-sub" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 170 }}>
                  med {fmt(c.engagement.median)} · {c.outlierCount} outliers
                </span>
              </span>
              {c.growth.rising && <TrendingUp size={13} style={{ color: "var(--positive)", flexShrink: 0 }} />}
            </button>
          );
        })}
      </div>

      {/* Detail */}
      <div className="stack" style={{ gap: 14 }}>
        <div className="card card-pad">
          <div className="row-between" style={{ alignItems: "flex-start" }}>
            <div className="col" style={{ gap: 4, minWidth: 0 }}>
              <div className="row gap-8" style={{ alignItems: "center" }}>
                <span className="section-title" style={{ fontSize: 16 }}>{creator.name}</span>
                <span className="cell-sub mono">{creator.handle}</span>
                {creator.growth.rising && <Pill variant="pos"><TrendingUp size={11} /> rising</Pill>}
              </div>
              {creator.bio && <span className="cell-sub" style={{ maxWidth: 560 }}>{creator.bio}</span>}
            </div>
            <a href={creator.profileUrl} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm"><ExternalLink size={13} /> Profile</a>
          </div>

          <div className="grid" style={{ gridTemplateColumns: "repeat(5, 1fr)", gap: 10, marginTop: 14 }}>
            {[
              { l: "Followers", v: fmt(creator.followers) },
              { l: "Median eng.", v: fmt(creator.engagement.median) },
              { l: "Best post", v: fmt(creator.engagement.max) },
              { l: "Outliers", v: String(creator.outlierCount) },
              { l: "Posts / week", v: creator.cadencePerWeek != null ? String(creator.cadencePerWeek) : "n/a" },
            ].map((s) => (
              <div key={s.l} className="col" style={{ gap: 2 }}>
                <span className="stat-value" style={{ fontSize: 20 }}>{s.v}</span>
                <span className="stat-label">{s.l}</span>
              </div>
            ))}
          </div>
          {creator.growth.trendMultiple != null && (
            <div className="cell-sub" style={{ marginTop: 10 }}>
              Recent posts run {creator.growth.trendMultiple}x their early-window average ({fmt(creator.growth.oldAvg)} then {fmt(creator.growth.newAvg)} now).
              {" "}Outlier = a post beating {fmt(creator.outlierThreshold)} total engagement (2.5x their own median).
            </div>
          )}
        </div>

        {/* Topic mix for this creator */}
        <div className="card card-pad">
          <div className="section-title" style={{ marginBottom: 12 }}>What {creator.name.split(" ")[0]} posts about</div>
          <TopicMix mix={creator.topicMix} />
        </div>

        {/* Hooks + words */}
        <div className="grid grid-2" style={{ gap: 14 }}>
          <div className="card card-pad">
            <div className="section-title" style={{ marginBottom: 10 }}>Top hooks (opening lines, word for word)</div>
            <div className="col" style={{ gap: 8 }}>
              {creator.hooks.slice(0, 8).map((h, i) => (
                <div key={i} className="row gap-8" style={{ alignItems: "flex-start" }}>
                  {h.isOutlier && <Flame size={13} style={{ color: "var(--red)", marginTop: 2, flexShrink: 0 }} />}
                  <span className="fs-13" style={{ minWidth: 0 }}>{h.hook}</span>
                  <span className="mono fs-11 text-faint" style={{ marginLeft: "auto", flexShrink: 0 }}>{fmt(h.total)}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="card card-pad">
            <div className="section-title" style={{ marginBottom: 10 }}>Words and tags they lean on</div>
            <div className="row gap-6 wrap" style={{ marginBottom: 12 }}>
              {creator.topWords.slice(0, 16).map(([w, n]) => (
                <span key={w} className="badge" title={`${n} posts`}>{w}<span className="text-faint" style={{ marginLeft: 5 }}>{n}</span></span>
              ))}
            </div>
            {creator.topHashtags.length > 0 && (
              <div className="row gap-6 wrap">
                {creator.topHashtags.slice(0, 10).map(([t, n]) => (
                  <span key={t} className="badge"><Hash size={10} />{t}<span className="text-faint" style={{ marginLeft: 4 }}>{n}</span></span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Verbatim posts */}
        <div className="card card-pad">
          <div className="row-between" style={{ marginBottom: 12 }}>
            <span className="section-title">Their posts, word for word ({creatorPosts.length})</span>
            <div className="row gap-8">
              <button
                className={`pill ${onlyOutliers ? "pill-red" : "pill-muted"}`}
                style={{ border: "none", cursor: "pointer" }}
                onClick={() => setOnlyOutliers(!onlyOutliers)}
              >
                <Flame size={11} /> outliers only
              </button>
              <div className="searchbox" style={{ width: 220 }}>
                <Search size={14} />
                <input placeholder="Search post text" value={q} onChange={(e) => setQ(e.target.value)} />
              </div>
            </div>
          </div>
          <div style={{ maxHeight: 720, overflowY: "auto", paddingRight: 4 }}>
            {loading && <div className="cell-sub">Loading posts...</div>}
            {!loading && shown.length === 0 && <div className="cell-sub">No posts match.</div>}
            {!loading && shown.map((p) => <PostCard key={p.id} p={p} />)}
          </div>
        </div>
      </div>
    </div>
  );
}
