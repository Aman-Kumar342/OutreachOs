import { Wand2, Flame, Sparkles } from "lucide-react";
import { db } from "@/lib/db";
import { PageHeader, Card, CardHead, Pill, ScoreBar, StatCard } from "@/components/ui/primitives";
import { HBars } from "@/components/ui/charts";

export default async function CreativeDirection() {
  const [concepts, hooks, styles] = await Promise.all([
    db.getCreativeConcepts(), db.getHookBank(), db.getCreativeStyles(),
  ]);

  const inProd = concepts.filter((c) => c.status === "in production").length;

  return (
    <div className="page">
      <PageHeader
        title="Creative Direction"
        desc="The brain behind the videos — proven hooks, scored concepts, and stylistic direction."
        actions={<button className="btn btn-accent btn-sm"><Sparkles size={14} /> Generate concepts</button>}
      />

      <div className="grid grid-3" style={{ marginBottom: 16 }}>
        <StatCard label="Concepts" value={String(concepts.length)} meta={`${inProd} in production`} icon={<Wand2 size={15} />} accent />
        <StatCard label="Proven hooks" value={String(hooks.length)} meta="in hook bank" icon={<Flame size={15} />} />
        <StatCard label="Top hook retention" value="71%" meta="FOMO format" icon={<Sparkles size={15} />} delta={{ value: "+9pt", direction: "up" }} />
      </div>

      <div className="grid" style={{ gridTemplateColumns: "minmax(0,1.5fr) minmax(0,1fr)", marginBottom: 16 }}>
        <Card>
          <CardHead title="Concept board" sub="hook · angle · emotional direction · CTA" />
          <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {concepts.map((c) => (
              <div key={c.id} className="card card-pad" style={{ boxShadow: "none", background: "var(--surface-2)" }}>
                <div className="row-between" style={{ marginBottom: 6 }}>
                  <span className="fw-650" style={{ fontSize: 14 }}>{c.hook}</span>
                  <Pill variant={c.status === "in production" ? "accent" : c.status === "approved" ? "pos" : "muted"}>{c.status}</Pill>
                </div>
                <div className="row wrap gap-6" style={{ marginBottom: 10 }}>
                  <span className="badge">{c.angle}</span>
                  <span className="badge">{c.emotion}</span>
                  <span className="badge">{c.format}</span>
                  <span className="badge">CTA: {c.cta}</span>
                </div>
                <div className="row gap-8">
                  <span className="fs-11 text-faint">Score</span>
                  <div style={{ width: 110 }}><ScoreBar score={c.score} /></div>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <div className="stack">
          <Card className="card-pad">
            <div className="section-title" style={{ marginBottom: 16 }}>Style usage</div>
            <HBars data={styles.map((s) => ({ label: s.label, value: s.value, display: `${s.value}%`, color: s.color }))} />
          </Card>
          <Card className="card-pad">
            <div className="section-title" style={{ marginBottom: 12 }}>Hook bank</div>
            {hooks.map((h, i) => (
              <div className="lrow" key={i} style={{ padding: "10px 0" }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="fs-13" style={{ fontWeight: 550 }}>{h.text}</div>
                  <div className="lrow-sub">{h.type} · {h.uses} uses</div>
                </div>
                <span className="pill pill-pos">{h.retention}</span>
              </div>
            ))}
          </Card>
        </div>
      </div>
    </div>
  );
}
