import Link from "next/link";
import { Film, ListVideo, Timer, Zap, ArrowUpRight, Wand2 } from "lucide-react";
import { db } from "@/lib/db";
import type { RenderStatus, PillVariant } from "@/lib/db";
import { PageHeader, Card, CardHead, StatCard, Pill, ScoreBar } from "@/components/ui/primitives";
import { Donut } from "@/components/ui/charts";

const KPI_ICONS = [<Film size={15} key="0" />, <ListVideo size={15} key="1" />, <Timer size={15} key="2" />, <Zap size={15} key="3" />];

const RENDER_VARIANT: Record<RenderStatus, PillVariant> = {
  queued: "muted", rendering: "blue", review: "amber", done: "pos", failed: "red",
};
const RENDER_COLOR: Record<RenderStatus, string> = {
  queued: "var(--gray-dot)", rendering: "var(--blue)", review: "var(--amber)", done: "var(--positive)", failed: "var(--red)",
};

export default async function VideoOverview() {
  const [kpis, jobs, concepts, styles] = await Promise.all([
    db.getVideoKpis(), db.getRenderJobs(), db.getCreativeConcepts(), db.getCreativeStyles(),
  ]);

  return (
    <div className="page">
      <PageHeader
        title="Video Automation"
        desc="AI-rendered video with real creative direction — hooks, styles, and a live render queue."
        actions={<>
          <Link href="/video/creative" className="btn btn-ghost btn-sm"><Wand2 size={14} /> Creative</Link>
          <Link href="/video/pipeline" className="btn btn-accent btn-sm">Pipeline <ArrowUpRight size={14} /></Link>
        </>}
      />

      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        {kpis.map((k, i) => (
          <StatCard key={k.id} label={k.label} value={k.value} meta={k.meta}
            icon={KPI_ICONS[i]} delta={k.delta} accent={k.accent} />
        ))}
      </div>

      <div className="grid" style={{ gridTemplateColumns: "minmax(0,2fr) minmax(0,1fr)", marginBottom: 16 }}>
        <Card>
          <CardHead title="Render queue" sub={`${jobs.length} jobs`} right={<Link href="/video/pipeline" className="btn btn-subtle btn-sm">Manage</Link>} />
          <div className="card-body" style={{ paddingTop: 6, paddingBottom: 6 }}>
            {jobs.map((j) => (
              <div className="lrow" key={j.id} style={{ alignItems: "flex-start" }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="row gap-8">
                    <span className="lrow-title" style={{ fontSize: 13 }}>{j.title}</span>
                  </div>
                  <div className="lrow-sub">{j.format} · {j.style} · {j.model} · {j.duration}</div>
                  {(j.status === "rendering" || j.status === "failed") && (
                    <div className="jobbar" style={{ marginTop: 8 }}>
                      <div className="jobbar-fill" style={{ width: `${j.progress}%`, background: RENDER_COLOR[j.status] }} />
                    </div>
                  )}
                </div>
                <div style={{ textAlign: "right", flexShrink: 0 }}>
                  <Pill variant={RENDER_VARIANT[j.status]}>{j.status}</Pill>
                  <div className="fs-11 text-faint" style={{ marginTop: 5 }}>{j.eta}</div>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="card-pad">
          <div className="section-title" style={{ marginBottom: 14 }}>Creative styles</div>
          <div className="row" style={{ justifyContent: "center", marginBottom: 18 }}>
            <Donut segments={styles} center={<><span className="mono fs-22 fw-650">126</span><span className="fs-11 text-faint">rendered</span></>} />
          </div>
          <div className="legend">
            {styles.map((s) => (
              <div className="legend-row" key={s.label}>
                <span className="legend-dot" style={{ background: s.color }} />
                <span className="legend-label">{s.label}</span><span className="legend-val">{s.value}%</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card>
        <CardHead title="Top creative concepts" sub="hook × angle × direction, scored" right={<Link href="/video/creative" className="btn btn-subtle btn-sm">Creative board</Link>} />
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>Hook</th><th>Angle</th><th>Direction</th><th>Format</th><th>Score</th><th>Status</th></tr></thead>
            <tbody>
              {concepts.slice(0, 5).map((c) => (
                <tr key={c.id} className={c.score >= 88 ? "tr-highlight" : ""}>
                  <td className="cell-strong" style={{ maxWidth: 280 }}>{c.hook}</td>
                  <td className="cell-sub">{c.angle}</td>
                  <td className="cell-sub">{c.emotion}</td>
                  <td className="cell-sub">{c.format}</td>
                  <td><div style={{ width: 84 }}><ScoreBar score={c.score} /></div></td>
                  <td><Pill variant={c.status === "in production" ? "accent" : c.status === "approved" ? "pos" : "muted"}>{c.status}</Pill></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
