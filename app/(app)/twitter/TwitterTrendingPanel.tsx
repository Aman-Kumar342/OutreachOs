import { Hash, TrendingUp, Flame, Lightbulb, ArrowUpRight } from "lucide-react";
import type { TwitterTrends } from "@/lib/db/types";

const MOMENTUM: Record<string, { label: string; cls: string }> = {
  hot: { label: "hot", cls: "pill-red" },
  rising: { label: "rising", cls: "pill-pos" },
  steady: { label: "steady", cls: "pill-muted" },
  cooling: { label: "cooling", cls: "pill-amber" },
};

// Trending hashtags + topics + grounded post ideas. Everything here is derived
// from the analyzed peer set + our proof, so suggestions stay in-context and
// the ideas point at reach/inbound rather than generic trend-chasing.
export function TwitterTrendingPanel({ trends }: { trends: TwitterTrends }) {
  return (
    <div className="grid" style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,1.4fr)", gap: 16 }}>
      {/* Hashtags + topics */}
      <div className="col" style={{ gap: 14 }}>
        <div>
          <div className="section-title row gap-6" style={{ marginBottom: 10 }}><Hash size={14} /> Trending hashtags</div>
          <div className="col" style={{ gap: 8 }}>
            {trends.trendingHashtags.map((h) => {
              const m = MOMENTUM[h.momentum] ?? MOMENTUM.steady;
              return (
                <div key={h.tag} className="card" style={{ padding: 10 }}>
                  <div className="row-between" style={{ marginBottom: 2 }}>
                    <span className="fs-13 fw-600 row gap-4"><Hash size={12} className="text-faint" />{h.tag}</span>
                    <span className={`pill ${m.cls}`} style={{ fontSize: 10 }}>{h.momentum === "hot" && <Flame size={10} />}{m.label}</span>
                  </div>
                  <div className="cell-sub">{h.note}</div>
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <div className="section-title row gap-6" style={{ marginBottom: 10 }}><TrendingUp size={14} /> Topics to ride</div>
          <div className="col" style={{ gap: 8 }}>
            {trends.trendingTopics.map((t) => (
              <div key={t.topic} className="card" style={{ padding: 10, borderLeft: `3px solid ${t.relevance === "high" ? "var(--accent-strong)" : "var(--border)"}` }}>
                <div className="row-between" style={{ marginBottom: 3 }}>
                  <span className="fs-13 fw-600">{t.topic}</span>
                  <span className="pill pill-muted" style={{ fontSize: 10 }}>{t.volume}</span>
                </div>
                <div className="cell-sub" style={{ marginBottom: 4 }}>{t.why}</div>
                <div className="fs-12"><span className="fw-600 text-accent">Our angle:</span> {t.angle}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Post ideas */}
      <div>
        <div className="section-title row gap-6" style={{ marginBottom: 10 }}><Lightbulb size={14} /> Post ideas (grounded in our proof)</div>
        <div className="col" style={{ gap: 10 }}>
          {trends.postIdeas.map((idea) => (
            <div key={idea.id} className="card" style={{ padding: 12 }}>
              <div className="fs-13 fw-600" style={{ marginBottom: 8, lineHeight: 1.45 }}>{idea.idea}</div>
              <div className="row gap-6 wrap">
                <span className="pill pill-accent" style={{ fontSize: 10 }}>{idea.angle}</span>
                <span className="pill pill-muted" style={{ fontSize: 10 }}>{idea.format}</span>
                {idea.trendTie && <span className="pill pill-pos" style={{ fontSize: 10 }}><Hash size={9} />{idea.trendTie}</span>}
              </div>
              <div className="cell-sub row gap-4" style={{ marginTop: 8, alignItems: "center" }}>
                <ArrowUpRight size={12} className="text-faint" /> based on: {idea.basedOn}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
