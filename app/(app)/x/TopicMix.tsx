import type { XTopicSlice } from "@/lib/db/types";

function fmt(n: number) {
  return n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, "") + "k" : String(n);
}

// "What % of posts are about what." A stacked bar + legend with avg engagement
// per topic, so you see both the volume mix and which topics actually land.
export function TopicMix({ mix, compact = false }: { mix: XTopicSlice[]; compact?: boolean }) {
  if (!mix.length) return null;
  return (
    <div>
      <div className="row" style={{ width: "100%", height: compact ? 12 : 18, borderRadius: 6, overflow: "hidden", border: "1px solid var(--border)" }}>
        {mix.map((t) => (
          <div
            key={t.topic}
            title={`${t.topic}: ${t.pct}% (${t.posts} posts)`}
            style={{ width: `${t.pct}%`, background: t.color, minWidth: t.pct > 0 ? 2 : 0 }}
          />
        ))}
      </div>
      {!compact && (
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 10, marginTop: 14 }}>
          {mix.map((t) => (
            <div key={t.topic} className="row gap-8" style={{ alignItems: "flex-start" }}>
              <span style={{ width: 10, height: 10, borderRadius: 3, background: t.color, marginTop: 4, flexShrink: 0 }} />
              <div className="col" style={{ gap: 1, minWidth: 0 }}>
                <div className="row gap-6" style={{ alignItems: "baseline" }}>
                  <span className="fs-13 fw-600">{t.pct}%</span>
                  <span className="fs-12 text-muted" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.topic}</span>
                </div>
                <span className="cell-sub mono">{t.posts} posts · {fmt(t.avgEngagement)} avg eng.</span>
              </div>
            </div>
          ))}
        </div>
      )}
      {compact && (
        <div className="row gap-10 wrap" style={{ marginTop: 8 }}>
          {mix.map((t) => (
            <span key={t.topic} className="row gap-4 fs-11 text-muted" style={{ alignItems: "center" }}>
              <span style={{ width: 8, height: 8, borderRadius: 2, background: t.color }} />
              {t.topic} {t.pct}%
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
