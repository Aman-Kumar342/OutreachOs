import { Package, CheckCircle2, Trophy, AlertTriangle } from "lucide-react";
import { db } from "@/lib/db";
import { PageHeader, StatCard, Card, CardHead } from "@/components/ui/primitives";
import { CandidatesTable } from "./CandidatesTable";

const LEVEL_ACCENT: Record<string, string> = {
  L1: "var(--accent)",
  L2: "var(--blue, #3b82f6)",
  L3: "var(--pos, #16a34a)"
};

export default async function ProductizationPage() {
  const [candidates, levels] = await Promise.all([
    db.getProductization(),
    db.getProductizationLevels()
  ]);

  const candidateCount = candidates.length;
  const readyCount = candidates.filter((p) => p.status === "ready").length;

  // Top candidate = lowest scope variance, then most shipments.
  const varianceRank: Record<string, number> = { low: 0, medium: 1, high: 2 };
  const topCandidate = [...candidates].sort((a, b) => {
    const v = varianceRank[a.scopeVariance] - varianceRank[b.scopeVariance];
    return v !== 0 ? v : b.shipments - a.shipments;
  })[0];

  return (
    <div className="page">
      <PageHeader
        title="Productization"
        desc="Freeze the variability in a winning build so revenue stops scaling with hours."
        actions={<button className="btn btn-ghost btn-sm">Export</button>}
      />

      <div className="grid grid-3" style={{ marginBottom: 16 }}>
        <StatCard
          label="Candidates"
          value={String(candidateCount)}
          meta="Offers under review for a freeze"
          icon={<Package size={15} />}
          accent
        />
        <StatCard
          label="Ready to freeze"
          value={String(readyCount)}
          meta={readyCount > 0 ? "Past the shipment floor, low variance" : "None cleared the bar yet"}
          icon={<CheckCircle2 size={15} />}
          delta={readyCount > 0 ? { value: "go", direction: "up" } : undefined}
        />
        <StatCard
          label="Top candidate"
          value={topCandidate?.offer ?? "None"}
          meta={topCandidate ? `${topCandidate.scopeVariance} variance · ${topCandidate.shipments} shipments` : undefined}
          icon={<Trophy size={15} />}
        />
      </div>

      <div className="stack">
        <Card>
          <CardHead
            title="Three levels"
            sub="How far to freeze, what it locks in, and when to make the move"
          />
          <div className="col">
            {levels.map((lvl, i) => (
              <div
                key={lvl.level}
                className="row gap-12"
                style={{
                  alignItems: "flex-start",
                  padding: "16px 0",
                  borderBottom: i < levels.length - 1 ? "1px solid var(--border)" : "none"
                }}
              >
                <span
                  className="mono fw-650"
                  style={{
                    flexShrink: 0,
                    width: 38,
                    height: 38,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: 10,
                    color: "#fff",
                    background: LEVEL_ACCENT[lvl.level] ?? "var(--accent)",
                    fontSize: 13
                  }}
                >
                  {lvl.level}
                </span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="row-between" style={{ alignItems: "flex-start", gap: 16 }}>
                    <div className="section-title">{lvl.templated}</div>
                    <span className="badge" style={{ flexShrink: 0 }}>{lvl.when}</span>
                  </div>
                  <div className="fs-13 text-muted" style={{ marginTop: 4 }}>{lvl.impact}</div>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <div
          className="row gap-12"
          style={{
            alignItems: "flex-start",
            padding: "14px 16px",
            borderRadius: 12,
            border: "1px solid var(--border)",
            background: "var(--amber-bg, rgba(245,158,11,0.07))"
          }}
        >
          <AlertTriangle size={16} className="text-amber" style={{ marginTop: 1, flexShrink: 0 }} />
          <div>
            <div className="section-title">Do not freeze too early</div>
            <p className="fs-13 text-muted" style={{ margin: "4px 0 0", lineHeight: 1.5 }}>
              Productizing before 3-4 shipments locks in the wrong template. The first two builds
              are still teaching you where the real scope variance lives. Freeze once, after the
              pattern is proven, or you ship a rigid package that fits nobody.
            </p>
          </div>
        </div>

        <CandidatesTable candidates={candidates} />
      </div>
    </div>
  );
}
