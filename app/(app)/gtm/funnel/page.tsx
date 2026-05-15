import { db } from "@/lib/db";
import { PageHeader, Card, CardHead, StatCard, TrendText } from "@/components/ui/primitives";
import { Funnel, LineChart } from "@/components/ui/charts";

export default async function GtmFunnel() {
  const [funnel, channels, reach] = await Promise.all([
    db.getGtmFunnel(), db.getGtmChannels(), db.getGtmReachTrend(),
  ]);

  const reachTotal = funnel[0]?.count ?? 0;
  const won = funnel[funnel.length - 1]?.count ?? 0;
  const overall = ((won / reachTotal) * 100).toFixed(2);

  return (
    <div className="page">
      <PageHeader title="Acquisition Funnel" desc="Where reach turns into revenue, and where it leaks." />

      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <StatCard label="Total reach (30d)" value="184k" meta="organic + paid" accent />
        <StatCard label="Lead conversion" value="11.9%" meta="engaged → lead" delta={{ value: "+1.4pt", direction: "up" }} />
        <StatCard label="Qualified rate" value="21.1%" meta="lead → qualified" delta={{ value: "+2pt", direction: "up" }} />
        <StatCard label="Reach → won" value={`${overall}%`} meta="end to end" />
      </div>

      <div className="grid" style={{ gridTemplateColumns: "minmax(0,1.3fr) minmax(0,1fr)", marginBottom: 16 }}>
        <Card>
          <CardHead title="Full funnel" sub="conversion at each stage" />
          <div className="card-body"><Funnel stages={funnel} /></div>
        </Card>
        <Card className="card-pad">
          <div className="section-title" style={{ marginBottom: 14 }}>Reach trend (8 weeks)</div>
          <LineChart data={reach} color="var(--positive)" />
          <div className="row-between" style={{ marginTop: 10 }}>
            <span className="fs-12 text-muted">120k → 184k</span>
            <TrendText value="+53%" direction="up" />
          </div>
        </Card>
      </div>

      <Card>
        <CardHead title="Channel efficiency" sub="lead share, volume, and CAC" />
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>Channel</th><th>Lead share</th><th>Leads</th><th>CAC</th><th>Trend</th></tr></thead>
            <tbody>
              {channels.map((c) => (
                <tr key={c.channel}>
                  <td className="cell-strong">{c.channel}</td>
                  <td style={{ width: 200 }}>
                    <div className="row gap-8">
                      <span className="score-track" style={{ flex: 1, maxWidth: 140 }}>
                        <span className="score-fill" style={{ width: `${c.share}%` }} />
                      </span>
                      <span className="mono fs-12 fw-600">{c.share}%</span>
                    </div>
                  </td>
                  <td className="mono cell-sub">{c.leads}</td>
                  <td className="mono cell-sub">{c.cac}</td>
                  <td><TrendText value={c.trend === "up" ? "rising" : c.trend === "down" ? "falling" : "flat"} direction={c.trend} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
