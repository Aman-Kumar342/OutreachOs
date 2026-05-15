import { db } from "@/lib/db";
import { PageHeader, Card, CardHead, StatCard, ScoreBar, Pill } from "@/components/ui/primitives";
import { RetentionCurve, Donut, BarChart } from "@/components/ui/charts";
import { TrendingUp, Eye, Clock, Search } from "lucide-react";

export default async function YouTubeAnalytics() {
  const [kpis, retention, traffic, keywords, videos] = await Promise.all([
    db.getYtKpis(), db.getYtRetention(), db.getYtTrafficSources(), db.getYtKeywords(), db.getYtVideos(),
  ]);

  const published = videos.filter((v) => v.stage === "published");
  const viewsBars = published.map((v) => ({ label: v.publishDate, value: v.views }));

  return (
    <div className="page">
      <PageHeader title="Channel Analytics" desc="Retention, traffic, views, and SEO performance in one view." />

      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <StatCard label="Views (28d)" value="612k" meta="+13% vs prior" icon={<Eye size={15} />} delta={{ value: "+13%", direction: "up" }} accent />
        <StatCard label="Avg view duration" value="5:48" meta="48% retention" icon={<Clock size={15} />} delta={{ value: "+0:22", direction: "up" }} />
        <StatCard label="Impressions CTR" value="6.8%" meta="above 5% benchmark" icon={<TrendingUp size={15} />} delta={{ value: "+0.9pt", direction: "up" }} />
        <StatCard label="Ranked keywords" value="4 / 6" meta="tracked terms" icon={<Search size={15} />} />
      </div>

      <div className="grid" style={{ gridTemplateColumns: "minmax(0,2fr) minmax(0,1fr)", marginBottom: 16 }}>
        <Card>
          <CardHead title="Audience retention" sub="curve across recent uploads" />
          <div className="card-body"><RetentionCurve data={retention} /></div>
        </Card>
        <Card className="card-pad">
          <div className="section-title" style={{ marginBottom: 14 }}>Traffic sources</div>
          <div className="row" style={{ justifyContent: "center", marginBottom: 18 }}>
            <Donut segments={traffic} center={<><span className="mono fs-22 fw-650">5</span><span className="fs-11 text-faint">sources</span></>} />
          </div>
          <div className="legend">
            {traffic.map((t) => (
              <div className="legend-row" key={t.label}>
                <span className="legend-dot" style={{ background: t.color }} />
                <span className="legend-label">{t.label}</span><span className="legend-val">{t.value}%</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid" style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,1.4fr)" }}>
        <Card className="card-pad">
          <div className="section-title" style={{ marginBottom: 16 }}>Views per upload</div>
          <BarChart data={viewsBars} color="var(--red)" />
        </Card>
        <Card>
          <CardHead title="Keyword SEO" sub="search opportunities" />
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr><th>Keyword</th><th>Volume</th><th>Difficulty</th><th>Rank</th><th>Opportunity</th></tr></thead>
              <tbody>
                {keywords.map((k) => (
                  <tr key={k.keyword}>
                    <td className="cell-strong">{k.keyword}</td>
                    <td className="cell-sub mono">{k.volume}</td>
                    <td><div style={{ width: 70 }}><ScoreBar score={k.difficulty} /></div></td>
                    <td>{k.rank ? <span className="mono cell-sub">#{k.rank}</span> : <Pill variant="muted">unranked</Pill>}</td>
                    <td><div style={{ width: 70 }}><ScoreBar score={k.opportunity} /></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
