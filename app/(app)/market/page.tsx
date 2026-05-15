import {
  Radar, TrendingUp, TrendingDown, Clock, ArrowUpRight, ArrowDownRight
} from "lucide-react";
import { db } from "@/lib/db";
import {
  PageHeader, Card, CardHead, StatCard, Pill, TrendText
} from "@/components/ui/primitives";

function freshness(days: number) {
  if (days <= 0) return "today";
  if (days === 1) return "1d ago";
  return `${days}d ago`;
}

function barColor(dir: "up" | "down" | "flat") {
  return dir === "up" ? "var(--accent)" : dir === "down" ? "var(--red)" : "var(--faint)";
}

export default async function MarketPage() {
  const [signals, trends] = await Promise.all([
    db.getMarketSignals(),
    db.getTrends()
  ]);

  const rising = signals.filter((s) => s.direction === "up").length;
  const cooling = signals.filter((s) => s.direction === "down").length;

  return (
    <div className="page">
      <PageHeader
        title="Market Signals"
        desc="Daily sensing of demand movement across public surfaces."
        actions={<>
          <button className="btn btn-ghost btn-sm">Export</button>
          <button className="btn btn-accent btn-sm">Rescan now <ArrowUpRight size={14} /></button>
        </>}
      />

      {/* Summary tiles */}
      <div className="grid grid-3" style={{ marginBottom: 16 }}>
        <StatCard
          label="Signals tracked"
          value={String(signals.length)}
          meta="Across 6 public surfaces"
          icon={<Radar size={15} />}
          accent
        />
        <StatCard
          label="Rising segments"
          value={String(rising)}
          meta="Demand moving up"
          icon={<TrendingUp size={15} />}
          delta={{ value: "+27%", direction: "up" }}
        />
        <StatCard
          label="Cooling segments"
          value={String(cooling)}
          meta="Demand moving down"
          icon={<TrendingDown size={15} />}
          delta={{ value: "-40%", direction: "down" }}
        />
      </div>

      {/* Live market signals */}
      <Card style={{ marginBottom: 16 }}>
        <CardHead
          title="Live market signals"
          sub="Topic clusters ranked by movement magnitude"
          right={<span className="pill pill-accent"><Radar size={12} /> Daily scan</span>}
        />
        <div className="card-body" style={{ paddingTop: 4, paddingBottom: 4 }}>
          {signals.map((s) => (
            <div className="lrow" key={s.id} style={{ alignItems: "flex-start" }}>
              <span className="badge" style={{ marginTop: 1, flexShrink: 0 }}>{s.source}</span>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="row gap-8" style={{ flexWrap: "wrap" }}>
                  <span className="lrow-title">{s.topic}</span>
                  <span className="lrow-sub" style={{ marginTop: 0 }}>{s.segment}</span>
                </div>
                <div className="row gap-8" style={{ marginTop: 8 }}>
                  <div
                    style={{
                      width: 160, height: 6, borderRadius: 4,
                      background: "var(--surface-3)", overflow: "hidden", flexShrink: 0
                    }}
                  >
                    <div
                      style={{
                        width: `${Math.min(100, Math.abs(s.magnitude))}%`,
                        height: "100%", borderRadius: 4,
                        background: barColor(s.direction)
                      }}
                    />
                  </div>
                  <TrendText value={`${Math.abs(s.magnitude)}%`} direction={s.direction} />
                </div>
                <div className="lrow-sub" style={{ marginTop: 6 }}>{s.predictedImpact}</div>
              </div>
              <div className="col" style={{ alignItems: "flex-end", flexShrink: 0, gap: 6 }}>
                <span className="fs-11 text-faint row gap-6"><Clock size={11} /> {freshness(s.freshnessDays)}</span>
                {s.confidence && (
                  <Pill variant={s.confidence === "high" ? "pos" : s.confidence === "medium" ? "blue" : "muted"}>
                    {s.confidence}
                  </Pill>
                )}
              </div>
            </div>
          ))}
        </div>
      </Card>

      {/* Named demand shifts */}
      <Card>
        <CardHead
          title="Named demand shifts"
          sub="Tracked narrative movements and where attention is flowing"
        />
        <div className="card-body" style={{ paddingTop: 4, paddingBottom: 4 }}>
          {trends.map((t) => (
            <div className="lrow" key={t.id}>
              <span
                className={`dot ${t.status === "rising" ? "dot-live" : "dot-review"}`}
                style={{ marginTop: 2, flexShrink: 0 }}
              />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="row gap-8" style={{ flexWrap: "wrap" }}>
                  <span className="lrow-title">{t.from}</span>
                  {t.status === "rising"
                    ? <ArrowUpRight size={14} className="text-accent" />
                    : <ArrowDownRight size={14} className="text-amber" />}
                  <span className="lrow-title">{t.to}</span>
                </div>
                <div className="row gap-6" style={{ marginTop: 6 }}>
                  {t.sources.map((src) => (
                    <span className="badge" key={src}>{src}</span>
                  ))}
                </div>
              </div>
              <div className="lrow-actions">
                <Pill variant={t.status === "rising" ? "pos" : "amber"}>
                  {t.status === "rising" ? "Rising" : "Cooling"}
                </Pill>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
