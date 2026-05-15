import Link from "next/link";
import { CircleDollarSign, Coins, TrendingUp, Trophy, ArrowUpRight, Rocket } from "lucide-react";
import { db } from "@/lib/db";
import { PageHeader, Card, CardHead, StatCard, Pill, ProgressBar, ScoreBar } from "@/components/ui/primitives";
import { Funnel, HBars } from "@/components/ui/charts";

const KPI_ICONS = [<CircleDollarSign size={15} key="0" />, <Coins size={15} key="1" />, <TrendingUp size={15} key="2" />, <Trophy size={15} key="3" />];

const LAUNCH_VARIANT = { upcoming: "blue", active: "pos", shipped: "muted" } as const;

export default async function GtmOverview() {
  const [kpis, funnel, channels, launches, positioning] = await Promise.all([
    db.getGtmKpis(), db.getGtmFunnel(), db.getGtmChannels(), db.getGtmLaunches(), db.getGtmPositioning(),
  ]);

  return (
    <div className="page">
      <PageHeader
        title="GTM Command"
        desc="Your go-to-market control center — funnel, channel mix, launches, and positioning."
        actions={<>
          <Link href="/gtm/campaigns" className="btn btn-ghost btn-sm"><Rocket size={14} /> Campaigns</Link>
          <Link href="/gtm/funnel" className="btn btn-accent btn-sm">Funnel <ArrowUpRight size={14} /></Link>
        </>}
      />

      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        {kpis.map((k, i) => (
          <StatCard key={k.id} label={k.label} value={k.value} meta={k.meta}
            icon={KPI_ICONS[i]} delta={k.delta} accent={k.accent} />
        ))}
      </div>

      <div className="grid" style={{ gridTemplateColumns: "minmax(0,1.4fr) minmax(0,1fr)", marginBottom: 16 }}>
        <Card>
          <CardHead title="Acquisition funnel" sub="reach → closed won" right={<Link href="/gtm/funnel" className="btn btn-subtle btn-sm">Details</Link>} />
          <div className="card-body"><Funnel stages={funnel} /></div>
        </Card>

        <Card className="card-pad">
          <div className="row-between" style={{ marginBottom: 16 }}>
            <span className="section-title">Channel mix</span>
            <span className="card-sub">by lead share</span>
          </div>
          <HBars data={channels.map((c) => ({ label: c.channel, value: c.share, display: `${c.share}%` }))} />
        </Card>
      </div>

      <div className="grid" style={{ gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)" }}>
        <Card>
          <CardHead title="Launch calendar" sub={`${launches.filter((l) => l.status !== "shipped").length} in flight`} />
          <div className="card-body" style={{ paddingTop: 6, paddingBottom: 6 }}>
            {launches.map((l) => (
              <div className="lrow" key={l.id} style={{ alignItems: "flex-start" }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="row gap-8">
                    <span className="lrow-title" style={{ fontSize: 13 }}>{l.name}</span>
                    <Pill variant={LAUNCH_VARIANT[l.status]}>{l.status}</Pill>
                  </div>
                  <div className="lrow-sub">{l.date} · {l.channels.join(", ")}</div>
                  <div style={{ marginTop: 7 }}><ProgressBar value={l.readiness} emerald={l.readiness === 100} /></div>
                </div>
                <span className="mono fs-13 fw-600" style={{ minWidth: 38, textAlign: "right" }}>{l.readiness}%</span>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardHead title="Positioning strength" sub="message × proof by segment" />
          <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {positioning.map((p) => (
              <div key={p.segment}>
                <div className="row-between" style={{ marginBottom: 5 }}>
                  <span className="fw-600 fs-13">{p.segment}</span>
                  <div style={{ width: 90 }}><ScoreBar score={p.strength} /></div>
                </div>
                <div className="fs-12 text-muted">“{p.message}”</div>
                <div className="fs-11 text-faint" style={{ marginTop: 2 }}>Proof: {p.proof}</div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
