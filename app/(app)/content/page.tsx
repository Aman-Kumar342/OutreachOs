import Link from "next/link";
import {
  FileCheck, Layers, Activity, Eye, ArrowUpRight, Lightbulb, CalendarDays,
} from "lucide-react";
import { db } from "@/lib/db";
import type { ContentStatus, PillVariant } from "@/lib/db";
import {
  PageHeader, Card, CardHead, StatCard, Pill, ScoreBar,
} from "@/components/ui/primitives";
import { Donut, Heatmap } from "@/components/ui/charts";

const KPI_ICONS = [<FileCheck size={15} key="0" />, <Layers size={15} key="1" />, <Activity size={15} key="2" />, <Eye size={15} key="3" />];

const STATUS_VARIANT: Record<ContentStatus, PillVariant> = {
  idea: "muted", brief: "blue", draft: "amber", review: "amber", scheduled: "accent", published: "pos",
};
const STATUS_LABEL: Record<ContentStatus, string> = {
  idea: "Idea", brief: "Brief", draft: "Draft", review: "In review", scheduled: "Scheduled", published: "Published",
};

export default async function ContentOverview() {
  const [kpis, pieces, pillars, calendar, ideas] = await Promise.all([
    db.getContentKpis(), db.getContentPieces(), db.getContentPillars(),
    db.getContentCalendar(), db.getContentIdeas(),
  ]);

  const active = pieces.filter((p) => p.status !== "published");

  return (
    <div className="page">
      <PageHeader
        title="Content Studio"
        desc="Your multi-channel content engine — pipeline, calendar, and what to make next."
        actions={<>
          <Link href="/content/calendar" className="btn btn-ghost btn-sm"><CalendarDays size={14} /> Calendar</Link>
          <Link href="/content/ideas" className="btn btn-accent btn-sm">New idea <ArrowUpRight size={14} /></Link>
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
          <CardHead title="Content pipeline" sub={`${active.length} pieces in production`}
            right={<Link href="/content/calendar" className="btn btn-subtle btn-sm">View calendar</Link>} />
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr>
                <th>Title</th><th>Channel</th><th>Pillar</th><th>Funnel</th><th>Due</th><th>Status</th>
              </tr></thead>
              <tbody>
                {active.map((p) => (
                  <tr key={p.id}>
                    <td className="cell-strong" style={{ maxWidth: 280 }}>{p.title}</td>
                    <td className="cell-sub">{p.channel}</td>
                    <td className="cell-sub">{p.pillar}</td>
                    <td><span className="badge">{p.funnel}</span></td>
                    <td className="cell-sub">{p.due}</td>
                    <td><Pill variant={STATUS_VARIANT[p.status]}>{STATUS_LABEL[p.status]}</Pill></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="card-pad">
          <div className="row-between" style={{ marginBottom: 14 }}>
            <span className="section-title">Content mix</span>
            <span className="card-sub">by pillar</span>
          </div>
          <div className="row" style={{ justifyContent: "center", marginBottom: 18 }}>
            <Donut
              segments={pillars.map((p) => ({ value: p.share, color: p.color }))}
              center={<><span className="mono fs-22 fw-650">{pillars.reduce((s, p) => s + p.pieces, 0)}</span><span className="fs-11 text-faint">pieces</span></>}
            />
          </div>
          <div className="legend">
            {pillars.map((p) => (
              <div className="legend-row" key={p.name}>
                <span className="legend-dot" style={{ background: p.color }} />
                <span className="legend-label">{p.name}</span>
                <span className="legend-val">{p.share}%</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid" style={{ gridTemplateColumns: "minmax(0,1.4fr) minmax(0,1fr)" }}>
        <Card className="card-pad">
          <div className="row-between" style={{ marginBottom: 14 }}>
            <span className="section-title">Publishing cadence</span>
            <span className="card-sub">last 30 days</span>
          </div>
          <Heatmap days={calendar} columns={10} />
        </Card>

        <Card>
          <CardHead title="Top ideas to make next" sub="ranked by opportunity"
            right={<Link href="/content/ideas" className="btn btn-subtle btn-sm"><Lightbulb size={13} /> All</Link>} />
          <div className="card-body" style={{ paddingTop: 4, paddingBottom: 4 }}>
            {ideas.slice(0, 4).map((idea) => (
              <div className="lrow" key={idea.id}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="lrow-title" style={{ fontSize: 13 }}>{idea.title}</div>
                  <div className="lrow-sub">{idea.channel} · {idea.angle} · {idea.volume}</div>
                </div>
                <div style={{ width: 92 }}><ScoreBar score={idea.score} /></div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
