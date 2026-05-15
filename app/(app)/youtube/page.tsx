import Link from "next/link";
import { Users, Eye, Clock, MousePointerClick, ArrowUpRight, Clapperboard } from "lucide-react";
import { db } from "@/lib/db";
import { PageHeader, Card, CardHead, StatCard, Pill, ScoreBar } from "@/components/ui/primitives";
import { RetentionCurve, Donut, HBars } from "@/components/ui/charts";

const KPI_ICONS = [<Users size={15} key="0" />, <Eye size={15} key="1" />, <Clock size={15} key="2" />, <MousePointerClick size={15} key="3" />];

export default async function YouTubeOverview() {
  const [kpis, videos, retention, traffic, keywords] = await Promise.all([
    db.getYtKpis(), db.getYtVideos(), db.getYtRetention(), db.getYtTrafficSources(), db.getYtKeywords(),
  ]);

  const published = videos.filter((v) => v.stage === "published");

  return (
    <div className="page">
      <PageHeader
        title="YouTube Automation"
        desc="Channel growth, retention, and the next videos to ship — on autopilot."
        actions={<>
          <Link href="/youtube/videos" className="btn btn-ghost btn-sm"><Clapperboard size={14} /> Pipeline</Link>
          <Link href="/youtube/analytics" className="btn btn-accent btn-sm">Analytics <ArrowUpRight size={14} /></Link>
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
          <CardHead title="Audience retention" sub="avg across last 6 videos · 36% at end" />
          <div className="card-body">
            <RetentionCurve data={retention} />
            <div className="row-between" style={{ marginTop: 8, fontSize: 11.5, color: "var(--faint)" }}>
              <span>Intro</span><span>25%</span><span>50%</span><span>75%</span><span>End</span>
            </div>
          </div>
        </Card>

        <Card className="card-pad">
          <div className="row-between" style={{ marginBottom: 14 }}>
            <span className="section-title">Traffic sources</span>
            <span className="card-sub">28 days</span>
          </div>
          <div className="row" style={{ justifyContent: "center", marginBottom: 18 }}>
            <Donut segments={traffic} center={<><span className="mono fs-22 fw-650">612k</span><span className="fs-11 text-faint">views</span></>} />
          </div>
          <div className="legend">
            {traffic.map((t) => (
              <div className="legend-row" key={t.label}>
                <span className="legend-dot" style={{ background: t.color }} />
                <span className="legend-label">{t.label}</span>
                <span className="legend-val">{t.value}%</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid" style={{ gridTemplateColumns: "minmax(0,2fr) minmax(0,1fr)" }}>
        <Card>
          <CardHead title="Published videos" sub="performance" right={<Link href="/youtube/videos" className="btn btn-subtle btn-sm">Full pipeline</Link>} />
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr>
                <th>Title</th><th>Views</th><th>CTR</th><th>Retention</th><th>Status</th>
              </tr></thead>
              <tbody>
                {published.map((v) => (
                  <tr key={v.id}>
                    <td className="cell-strong" style={{ maxWidth: 260 }}>{v.title}</td>
                    <td className="mono cell-sub">{v.views.toLocaleString("en-US")}</td>
                    <td className="mono cell-sub">{v.ctr}%</td>
                    <td><div style={{ width: 80 }}><ScoreBar score={v.retention} /></div></td>
                    <td><Pill variant={v.statusVariant}>{v.status}</Pill></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="card-pad">
          <div className="row-between" style={{ marginBottom: 16 }}>
            <span className="section-title">Keyword opportunities</span>
            <Link href="/youtube/analytics" className="btn btn-subtle btn-sm">SEO</Link>
          </div>
          <HBars data={keywords.slice(0, 6).map((k) => ({ label: k.keyword, value: k.opportunity, display: String(k.opportunity) }))} />
        </Card>
      </div>
    </div>
  );
}
