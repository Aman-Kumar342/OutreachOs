import {
  CalendarDays, TrendingUp, Swords, Target as TargetIcon, ShieldAlert,
  Sparkles, ArrowUpRight, CircleDot, CheckCircle2
} from "lucide-react";
import { db } from "@/lib/db";
import {
  PageHeader, Card, CardHead, StatCard, Pill
} from "@/components/ui/primitives";
import type { ReactNode } from "react";
import type { Confidence, PillVariant } from "@/lib/db/types";

const STRIP_META: Record<
  string,
  { color: string; soft: string; icon: ReactNode }
> = {
  market: { color: "var(--positive)", soft: "var(--positive-soft)", icon: <TrendingUp size={15} /> },
  competitor: { color: "var(--blue)", soft: "var(--blue-soft)", icon: <Swords size={15} /> },
  opportunity: { color: "var(--accent)", soft: "var(--accent-soft)", icon: <TargetIcon size={15} /> },
  threat: { color: "var(--amber)", soft: "var(--amber-soft)", icon: <ShieldAlert size={15} /> },
};

const CONFIDENCE_PILL: Record<Confidence, PillVariant> = {
  high: "pos",
  medium: "accent",
  low: "amber",
};

export default async function ReportPage() {
  const weekly = await db.getWeeklyReport();

  const openCount = weekly.predictions.filter((p) => p.status === "open").length;
  const gradedCount = weekly.predictions.filter((p) => p.status === "graded").length;
  const highConf = weekly.predictions.filter((p) => p.confidence === "high").length;

  return (
    <div className="page">
      <PageHeader
        title="Weekly Report"
        desc={`Weekly Revenue Intelligence — ${weekly.weekOf}`}
        actions={<>
          <button className="btn btn-ghost btn-sm">Export PDF</button>
          <button className="btn btn-accent btn-sm">Share <ArrowUpRight size={14} /></button>
        </>}
      />

      {/* Act-on-this header band */}
      <Card className="card-pad" style={{ marginBottom: 16, borderColor: "var(--accent-line)", background: "var(--accent-soft)" }}>
        <div className="row gap-12" style={{ alignItems: "flex-start" }}>
          <span className="stat-ico accent" style={{ width: 34, height: 34, flexShrink: 0 }}>
            <Sparkles size={17} />
          </span>
          <div style={{ minWidth: 0 }}>
            <div className="eyebrow" style={{ color: "var(--accent-strong)" }}>This week</div>
            <div className="fs-18 fw-650" style={{ marginTop: 2, lineHeight: 1.25 }}>Act on this.</div>
            <div className="text-muted fs-13" style={{ marginTop: 4, maxWidth: 720 }}>
              Four signals graded by the External layer. Push claims automation now while pricing
              is stable; deprioritize saturated voice-agent and AI-SDR plays.
            </div>
          </div>
        </div>
      </Card>

      {/* Summary stat tiles */}
      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <StatCard label="Signals graded" value={`${weekly.summaries.length}`} meta="Market, competitor, opportunity, threat" icon={<CalendarDays size={15} />} accent />
        <StatCard label="Open predictions" value={`${openCount}`} meta="Awaiting realized closes" icon={<CircleDot size={15} />} />
        <StatCard label="Graded predictions" value={`${gradedCount}`} meta="Scored by Learning Loop" icon={<CheckCircle2 size={15} />} />
        <StatCard label="High-confidence" value={`${highConf} of ${weekly.predictions.length}`} meta="Calls flagged high confidence" icon={<TrendingUp size={15} />} />
      </div>

      {/* Four accent-bordered summary strips */}
      <div className="stack" style={{ gap: 10, marginBottom: 16 }}>
        {weekly.summaries.map((s) => {
          const meta = STRIP_META[s.key];
          return (
            <Card
              key={s.key}
              className="card-pad"
              style={{ borderLeft: `3px solid ${meta.color}`, paddingTop: 14, paddingBottom: 14 }}
            >
              <div className="row gap-12" style={{ alignItems: "flex-start" }}>
                <span
                  className="stat-ico"
                  style={{ background: meta.soft, color: meta.color, flexShrink: 0 }}
                >
                  {meta.icon}
                </span>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="row-between" style={{ marginBottom: 3 }}>
                    <span className="eyebrow" style={{ color: meta.color }}>{s.label}</span>
                    <Pill variant={s.variant}>{s.label}</Pill>
                  </div>
                  <div style={{ fontSize: 14, lineHeight: 1.45 }}>{s.text}</div>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Predictions */}
      <Card>
        <CardHead
          title="Predictions (to be graded)"
          sub={`${openCount} open · ${gradedCount} graded`}
          right={<Pill variant="muted">{weekly.weekOf}</Pill>}
        />
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Claim</th>
                <th>Confidence</th>
                <th className="right">Status</th>
              </tr>
            </thead>
            <tbody>
              {weekly.predictions.map((p, i) => (
                <tr key={i}>
                  <td className="cell-strong">{p.claim}</td>
                  <td>
                    <Pill variant={CONFIDENCE_PILL[p.confidence]}>
                      <span style={{ textTransform: "capitalize" }}>{p.confidence}</span>
                    </Pill>
                  </td>
                  <td className="right">
                    <span className="badge" style={{ textTransform: "capitalize" }}>
                      {p.status === "graded"
                        ? <CheckCircle2 size={12} />
                        : <CircleDot size={12} />}
                      {p.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="card-foot">
          <span className="text-faint fs-12">
            Predictions are graded against realized closes by the Learning Loop. Accurate sources
            gain weight; misses are demoted, recalibrating next week&apos;s calls.
          </span>
        </div>
      </Card>
    </div>
  );
}
