import Link from "next/link";
import {
  CircleDollarSign, Target as TargetIcon, Users, CalendarClock, ArrowUpRight,
  Check, X, TrendingUp, Gauge
} from "lucide-react";
import { db } from "@/lib/db";
import {
  PageHeader, Card, CardHead, StatCard, Pill, ProgressBar, ScoreBar,
  StatusDot, TrendText, Sparkline
} from "@/components/ui/primitives";

const KPI_ICONS = [<CircleDollarSign size={15} key="0" />, <TargetIcon size={15} key="1" />, <Users size={15} key="2" />, <CalendarClock size={15} key="3" />];

function MrrChart({ data }: { data: number[] }) {
  const w = 560, h = 150, pad = 6;
  const max = 30, min = 0, span = max - min;
  const step = (w - pad * 2) / (data.length - 1);
  const pts = data.map((d, i) => [pad + i * step, h - pad - ((d - min) / span) * (h - pad * 2)]);
  const line = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  const area = `${line} L${w - pad},${h - pad} L${pad},${h - pad} Z`;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} preserveAspectRatio="none" style={{ display: "block" }}>
      {[0.25, 0.5, 0.75].map((g) => (
        <line key={g} x1={pad} x2={w - pad} y1={h * g} y2={h * g} stroke="var(--border)" strokeWidth="1" />
      ))}
      <path d={area} fill="var(--accent-soft)" />
      <path d={line} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {pts.map((p, i) => i === pts.length - 1 && (
        <circle key={i} cx={p[0]} cy={p[1]} r="4" fill="var(--accent)" stroke="#fff" strokeWidth="2" />
      ))}
    </svg>
  );
}

export default async function OverviewPage() {
  const [kpis, opportunities, weekly, economics, approvals, fleet, agency] = await Promise.all([
    db.getKpis(), db.getOpportunities(), db.getWeeklyReport(), db.getEconomics(),
    db.getPendingApprovals(), db.getAgentFleet(), db.getAgency()
  ]);

  const mrrProgress = Math.round((agency.currentMrr / agency.targetMrr) * 100);

  return (
    <div className="page">
      <PageHeader
        title="Overview"
        desc="What changed, what to sell next, and what needs you — at a glance."
        actions={<>
          <button className="btn btn-ghost btn-sm">Export</button>
          <Link href="/report" className="btn btn-accent btn-sm">View weekly report <ArrowUpRight size={14} /></Link>
        </>}
      />

      {/* KPI row */}
      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        {kpis.map((k, i) => (
          <StatCard key={k.id} label={k.label} value={k.value} meta={k.meta}
            icon={KPI_ICONS[i]} delta={k.delta} accent={k.accent} />
        ))}
      </div>

      {/* What to sell + This week */}
      <div className="grid" style={{ gridTemplateColumns: "minmax(0,2fr) minmax(0,1fr)", marginBottom: 16 }}>
        <Card>
          <CardHead title="What to sell next" sub="Offer × segment, ranked by opportunity score"
            right={<Link href="/opportunities" className="btn btn-subtle btn-sm">All opportunities</Link>} />
          <div className="tbl-wrap">
            <table className="tbl">
              <thead><tr>
                <th>Offer</th><th>Segment</th><th>Demand</th><th>Comp.</th><th>Margin</th><th>Score</th><th className="right">Action</th>
              </tr></thead>
              <tbody>
                {opportunities.slice(0, 4).map((o) => (
                  <tr key={o.id} className={o.rank === 1 ? "tr-highlight" : ""}>
                    <td className="cell-strong">{o.offer}</td>
                    <td className="cell-sub">{o.segment}</td>
                    <td><TrendText value={o.demand} direction={o.demandDir} /></td>
                    <td className="cell-sub">{o.competition}</td>
                    <td className="cell-sub">{o.margin}</td>
                    <td><ScoreBar score={o.score} /></td>
                    <td className="right"><Pill variant={o.actionVariant}>{o.action}</Pill></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="card-pad">
          <div className="row-between" style={{ marginBottom: 6 }}>
            <span className="section-title">This week</span>
            <span className="card-sub">{weekly.weekOf}</span>
          </div>
          {weekly.summaries.map((s) => (
            <div className="sumitem" key={s.key}>
              <span className={`dot dot-${s.variant === "pos" || s.variant === "accent" ? "live" : s.variant === "amber" ? "review" : "queued"}`} />
              <div>
                <div className="sum-label">{s.label}</div>
                <div className="sum-text">{s.text}</div>
              </div>
            </div>
          ))}
        </Card>
      </div>

      {/* MRR progress + Path + Approvals */}
      <div className="grid" style={{ gridTemplateColumns: "minmax(0,2fr) minmax(0,1fr)" }}>
        <Card>
          <CardHead title="MRR progress" sub={`${mrrProgress}% to $30k target`}
            right={<span className="pill pill-accent"><TrendingUp size={12} /> Path B</span>} />
          <div className="card-body">
            <div className="row-between" style={{ marginBottom: 10 }}>
              <span className="mono fs-22 fw-650">$5,000</span>
              <span className="mono fs-13 text-faint">$30,000</span>
            </div>
            <MrrChart data={[3.4, 3.6, 4.0, 4.1, 4.5, 4.7, 5.0]} />
            <div style={{ marginTop: 16 }}>
              <div className="progress-labels"><span>Path to $30k</span><span>{mrrProgress}%</span></div>
              <ProgressBar value={mrrProgress} emerald />
              <div className="grid" style={{ gridTemplateColumns: "1fr 1fr 1fr", marginTop: 14 }}>
                {economics.map((e) => (
                  <div key={e.path} className="card card-pad" style={{ boxShadow: "none", borderColor: e.recommended ? "var(--accent-line)" : "var(--border)", background: e.recommended ? "var(--accent-soft)" : "var(--surface-2)" }}>
                    <div className="row-between">
                      <span className="badge">Path {e.path}</span>
                      {e.recommended && <Pill variant="accent"><Check size={11} /> Pick</Pill>}
                    </div>
                    <div className="mono fw-650" style={{ marginTop: 8, fontSize: 15 }}>{e.total}</div>
                    <div className="cell-sub">{e.clients} × {e.avg}</div>
                    <div className="fs-11 text-faint" style={{ marginTop: 4 }}>{e.fit}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Card>

        <Card>
          <CardHead title="Needs your approval" sub={`${approvals.length} pending`}
            right={<Link href="/approvals" className="btn btn-subtle btn-sm">All</Link>} />
          <div className="card-body" style={{ paddingTop: 4, paddingBottom: 4 }}>
            {approvals.map((a) => (
              <div className="lrow" key={a.id}>
                <span className="dot dot-review" style={{ marginTop: 2 }} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="row gap-6">
                    <span className="badge">{a.kind}</span>
                    <span className="lrow-title" style={{ fontSize: 12.5 }}>{a.title}</span>
                  </div>
                  <div className="lrow-sub">{a.requestedBy} · {a.requestedAt}</div>
                </div>
                <div className="lrow-actions">
                  <button className="btn btn-accent btn-sm"><Check size={13} /></button>
                  <button className="btn btn-danger btn-sm"><X size={13} /></button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Agent status */}
      <Card className="card-pad" style={{ marginTop: 16 }}>
        <div className="row-between" style={{ marginBottom: 14 }}>
          <span className="section-title">Agent status</span>
          <Link href="/agents" className="btn btn-subtle btn-sm">Manage fleet</Link>
        </div>
        <div className="grid" style={{ gridTemplateColumns: "repeat(4, minmax(0,1fr))", gap: 10 }}>
          {fleet.map((ag) => (
            <div key={ag.id} className="card card-pad" style={{ boxShadow: "none", background: "var(--surface-2)", padding: 12 }}>
              <div className="row gap-8">
                <StatusDot status={ag.status} pulse />
                <span className="fs-13 fw-600" style={{ lineHeight: 1.2 }}>{ag.name}</span>
              </div>
              <div className="row-between" style={{ marginTop: 8 }}>
                <span className="fs-11 text-faint">{ag.tier} · {ag.cadence}</span>
                <span className="pill pill-muted" style={{ textTransform: "capitalize" }}>{ag.status}</span>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
