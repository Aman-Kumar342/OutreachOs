import {
  Brain, Target as TargetIcon, ArrowUpDown, Gauge, Info, ArrowUpRight
} from "lucide-react";
import { db } from "@/lib/db";
import {
  PageHeader, Card, CardHead, StatCard, ScoreBar, ProgressBar, TrendText
} from "@/components/ui/primitives";

export default async function LearningPage() {
  const [entries, weights] = await Promise.all([
    db.getLearningEntries(), db.getSourceWeights()
  ]);

  const graded = entries.length;
  const avgAccuracy = graded
    ? Math.round(entries.reduce((s, e) => s + e.accuracy, 0) / graded)
    : 0;
  const upWeighted = weights.filter((w) => w.trend === "up").length;

  return (
    <div className="page">
      <PageHeader
        title="Learning"
        desc="Every external prediction is graded against realized revenue; sources are re-weighted."
        actions={
          <button className="btn btn-accent btn-sm">
            Run grading <ArrowUpRight size={14} />
          </button>
        }
      />

      {/* Summary tiles */}
      <div className="grid grid-3" style={{ marginBottom: 16 }}>
        <StatCard
          label="Avg prediction accuracy"
          value={`${avgAccuracy}%`}
          meta="Across graded predictions"
          icon={<TargetIcon size={15} />}
          accent
          delta={{ value: "+4pp", direction: "up" }}
        />
        <StatCard
          label="Predictions graded"
          value={`${graded}`}
          meta="This cycle"
          icon={<Gauge size={15} />}
        />
        <StatCard
          label="Sources up-weighted"
          value={`${upWeighted} / ${weights.length}`}
          meta="Re-weighted on realized outcomes"
          icon={<ArrowUpDown size={15} />}
          delta={{ value: `${upWeighted}`, direction: "up" }}
        />
      </div>

      {/* Grading + Source weights */}
      <div className="grid" style={{ gridTemplateColumns: "minmax(0,2fr) minmax(0,1fr)" }}>
        <Card>
          <CardHead
            title="Prediction grading"
            sub="External predictions scored against realized revenue"
            right={<span className="pill pill-muted"><Brain size={12} /> Learning loop</span>}
          />
          <div className="tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Prediction</th>
                  <th>Predicted</th>
                  <th>Actual</th>
                  <th>Accuracy</th>
                  <th>Source</th>
                  <th className="right">Weight Δ</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => {
                  const positive = e.weightDelta >= 0;
                  return (
                    <tr key={e.id}>
                      <td className="cell-strong">{e.prediction}</td>
                      <td className="mono">{e.predicted}</td>
                      <td className="mono">{e.actual}</td>
                      <td><ScoreBar score={e.accuracy} /></td>
                      <td className="cell-sub">{e.source}</td>
                      <td className="right">
                        <span className="mono" style={{ display: "inline-flex", justifyContent: "flex-end" }}>
                          <TrendText
                            value={`${positive ? "+" : ""}${e.weightDelta}`}
                            direction={positive ? "up" : "down"}
                          />
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="card-pad">
          <div className="row-between" style={{ marginBottom: 14 }}>
            <span className="section-title">Source weights</span>
            <span className="card-sub">{weights.length} sources</span>
          </div>

          <div className="stack" style={{ gap: 16 }}>
            {weights.map((w) => (
              <div key={w.source}>
                <div className="row-between" style={{ marginBottom: 6 }}>
                  <span className="fs-13 fw-600">{w.source}</span>
                  <div className="row gap-8">
                    <span className="mono fs-13 fw-600 tnum">{w.weight}</span>
                    <TrendText
                      value={w.trend === "up" ? "rising" : w.trend === "down" ? "falling" : "stable"}
                      direction={w.trend}
                    />
                  </div>
                </div>
                <ProgressBar value={w.weight} emerald={w.trend === "up"} />
              </div>
            ))}
          </div>

          <div
            className="row gap-8"
            style={{
              marginTop: 18,
              padding: "10px 12px",
              borderRadius: 8,
              background: "var(--surface-2)",
              border: "1px solid var(--border)",
              alignItems: "flex-start"
            }}
          >
            <Info size={14} className="text-faint" style={{ marginTop: 1, flexShrink: 0 }} />
            <span className="fs-11 text-faint" style={{ lineHeight: 1.5 }}>
              Minimum-sample gating: a source is only re-weighted after enough graded
              predictions clear the confidence threshold, so single outliers do not swing weights.
            </span>
          </div>
        </Card>
      </div>
    </div>
  );
}
