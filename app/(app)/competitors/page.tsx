import { Building2, ShieldAlert, Ban, TrendingUp, Target, Lightbulb, FileText, BarChart3 } from "lucide-react";
import { db } from "@/lib/db";
import { PageHeader, Card, CardHead, Pill } from "@/components/ui/primitives";
import { CompetitorMatrix } from "./CompetitorMatrix";
import { CompetitorRoster } from "./CompetitorRoster";

const TONE: Record<string, string> = {
  pos: "var(--positive)",
  accent: "var(--accent-strong)",
  amber: "var(--amber)",
  muted: "var(--text)",
};

function ScoreRow({ label, score, right, sub }: { label: string; score: number; right?: string; sub?: string }) {
  return (
    <div style={{ padding: "10px 0", borderBottom: "1px solid var(--border)" }}>
      <div className="row-between" style={{ marginBottom: 6 }}>
        <span className="fs-13 fw-600">{label}</span>
        <span className="mono fs-12 text-muted">{right ?? score}</span>
      </div>
      <div className="progress"><div className="progress-fill" style={{ width: `${score}%` }} /></div>
      {sub && <div className="cell-sub" style={{ marginTop: 5 }}>{sub}</div>}
    </div>
  );
}

function RangeBar({ name, lowK, highK, unit, note, max = 30 }: { name: string; lowK: number; highK: number; unit: string; note: string; max?: number }) {
  const left = (lowK / max) * 100;
  const width = Math.max(2, ((highK - lowK) / max) * 100);
  return (
    <div style={{ padding: "10px 0", borderBottom: "1px solid var(--border)" }}>
      <div className="row-between" style={{ marginBottom: 6 }}>
        <span className="fs-13 fw-600">{name}</span>
        <span className="mono fs-12 text-muted">${lowK}k–${highK}k {unit}</span>
      </div>
      <div className="progress" style={{ position: "relative", height: 8 }}>
        <div className="progress-fill" style={{ position: "absolute", left: `${left}%`, width: `${width}%`, background: "linear-gradient(90deg, var(--accent), var(--positive))" }} />
      </div>
      <div className="cell-sub" style={{ marginTop: 5 }}>{note}</div>
    </div>
  );
}

export default async function CompetitorsPage() {
  const [competitors, b, discovery] = await Promise.all([db.getCompetitors(), db.getMarketBenchmarks(), db.getCompetitorDiscovery()]);

  const hookSeen = new Set<string>();
  const hooks: { hook: string; from: string }[] = [];
  for (const c of competitors) {
    for (const h of c.saturatedHooks) {
      if (hookSeen.has(h)) continue;
      hookSeen.add(h);
      hooks.push({ hook: h, from: c.name });
    }
  }
  const maxThreat = Math.max(...b.threats.map((t) => t.count), 1);

  return (
    <div className="page fade-up">
      <PageHeader
        title="Competitor & Market Intelligence"
        desc={`Live external sweep, ${b.weekOf}. Web-sourced and vendor-skewed, so directional, not gospel.`}
        actions={<>
          <span className="pill pill-muted">confidence: {b.confidence}</span>
          <button className="btn btn-ghost btn-sm"><FileText size={14} /> Full report</button>
        </>}
      />

      {/* The discovered competitor roster (listed across platforms) */}
      <Card style={{ marginBottom: 16 }}>
        <CardHead
          title={`Competitor roster: ${discovery.count} found across platforms`}
          sub={`${discovery.byThreat.high} high · ${discovery.byThreat.moderate} moderate · ${discovery.byThreat.low} low. Click a row for offer, pricing, handles and sources.`}
          right={<span className="pill pill-muted">15-lane web sweep</span>}
        />
        <div className="card-body">
          <CompetitorRoster discovery={discovery} />
          <div className="cell-sub" style={{ marginTop: 10 }}>{discovery.note}</div>
        </div>
      </Card>

      {/* Research headline metrics (not generic KPIs) */}
      <div className="grid grid-3" style={{ marginBottom: 16 }}>
        {b.headline.map((h) => (
          <div key={h.id} className="card stat-card">
            <div className="row-between">
              <span className="stat-label">{h.label}</span>
              <span className="pill pill-muted" style={{ fontSize: 10 }}>{h.confidence}</span>
            </div>
            <div className="stat-value" style={{ color: TONE[h.tone], fontSize: 24 }}>{h.value}</div>
            <div className="stat-meta">{h.sub}</div>
          </div>
        ))}
      </div>

      {/* Category demand + threats */}
      <div className="grid" style={{ gridTemplateColumns: "minmax(0,2fr) minmax(0,1fr)", marginBottom: 16 }}>
        <Card>
          <CardHead title="Category demand × repricing" sub="Where the money is moving, scored 0-100"
            right={<span className="row gap-6 text-accent"><TrendingUp size={14} /></span>} />
          <div className="card-body" style={{ paddingTop: 6 }}>
            {b.categoryDemand.map((c) => (
              <ScoreRow key={c.category} label={c.category} score={c.score} right={`${c.score}`} sub={`${c.demand} · ${c.budget} · ${c.note}`} />
            ))}
          </div>
        </Card>
        <Card className="card-pad">
          <div className="row gap-8" style={{ marginBottom: 14 }}>
            <span className="stat-ico accent"><ShieldAlert size={14} /></span>
            <span className="section-title">Threat distribution</span>
          </div>
          {b.threats.map((t) => (
            <div key={t.label} style={{ marginBottom: 12 }}>
              <div className="row-between" style={{ marginBottom: 5 }}>
                <span className="fs-13">{t.label} threat</span>
                <span className="mono fs-13 fw-600">{t.count}</span>
              </div>
              <div className="progress"><div className="progress-fill" style={{ width: `${(t.count / maxThreat) * 100}%`, background: t.label === "High" ? "var(--red)" : t.label === "Moderate" ? "var(--amber)" : "var(--gray-dot)" }} /></div>
            </div>
          ))}
          <div className="cell-sub" style={{ marginTop: 8 }}>{competitors.length} competitors tracked. The Notus and generic AAAs carry the most pressure.</div>
        </Card>
      </div>

      {/* Price bands + offers getting traction */}
      <div className="grid grid-2" style={{ marginBottom: 16 }}>
        <Card>
          <CardHead title="Competitor price bands" sub="Monthly retainer / build, scaled to $30k" right={<BarChart3 size={14} />} />
          <div className="card-body" style={{ paddingTop: 6 }}>
            {b.priceBands.map((p) => <RangeBar key={p.name} {...p} />)}
          </div>
        </Card>
        <Card>
          <CardHead title="Offers getting traction" sub="What is actually selling, with the proof shape buyers believe"
            right={<Target size={14} />} />
          <div className="card-body" style={{ paddingTop: 6 }}>
            {b.offerTraction.map((o) => (
              <ScoreRow key={o.offer} label={o.offer} score={o.score} right={`${o.score}`} sub={o.proof} />
            ))}
          </div>
        </Card>
      </div>

      {/* White space + content angles */}
      <div className="grid grid-2" style={{ marginBottom: 16 }}>
        <Card>
          <CardHead title="White space (scored)" sub="Offers and angles nobody owns well yet" right={<Lightbulb size={14} />} />
          <div className="card-body" style={{ paddingTop: 6 }}>
            {b.whiteSpace.map((w) => (
              <ScoreRow key={w.opportunity} label={w.opportunity} score={w.score} right={`${w.score}`} sub={w.rationale} />
            ))}
          </div>
        </Card>
        <Card>
          <CardHead title="Content angles that convert" sub="Engagement range (directional); generic AI is throttled" />
          <div className="card-body" style={{ paddingTop: 6 }}>
            {b.contentAngles.map((a) => (
              <div key={a.angle} style={{ padding: "10px 0", borderBottom: "1px solid var(--border)" }}>
                <div className="row-between" style={{ marginBottom: 6 }}>
                  <span className="fs-13 fw-600">{a.angle}</span>
                  <span className="mono fs-12 text-muted">{a.low}-{a.high}%</span>
                </div>
                <div className="progress" style={{ position: "relative" }}>
                  <div className="progress-fill" style={{ position: "absolute", left: `${(a.low / 15) * 100}%`, width: `${Math.max(2, ((a.high - a.low) / 15) * 100)}%` }} />
                </div>
                <div className="cell-sub" style={{ marginTop: 5 }}>{a.note}</div>
              </div>
            ))}
            <div className="cell-sub" style={{ marginTop: 8 }}>Edited-for-voice posts outperform raw AI by ~34%. Our edge: real rebuild numbers as data hooks.</div>
          </div>
        </Card>
      </div>

      {/* The named competitor matrix */}
      <Card style={{ marginBottom: 16 }}>
        <CompetitorMatrix competitors={competitors} />
      </Card>

      {/* Saturated hooks */}
      <Card className="card-pad" style={{ marginBottom: 16 }}>
        <div className="row-between">
          <div className="row gap-8">
            <span className="stat-ico"><Ban size={14} /></span>
            <span className="section-title">Saturated hooks to avoid</span>
          </div>
          <span className="pill pill-muted">{hooks.length} hooks</span>
        </div>
        <div className="row gap-8" style={{ flexWrap: "wrap", marginTop: 14 }}>
          {hooks.map(({ hook, from }) => (
            <span key={hook} className="badge" title={`Used by ${from}`}>{hook}<span className="text-faint" style={{ marginLeft: 6 }}>· {from}</span></span>
          ))}
        </div>
      </Card>

      {/* Sources */}
      <div className="row gap-8 wrap text-faint fs-12">
        <span className="fw-600">Sources:</span>
        {b.sources.map((s) => (
          <a key={s.url} href={s.url} target="_blank" rel="noreferrer" className="badge">{s.label}</a>
        ))}
      </div>
    </div>
  );
}
