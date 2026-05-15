import {
  Radio, Cpu, Zap, GraduationCap, Activity, AlertCircle, Clock
} from "lucide-react";
import { db } from "@/lib/db";
import {
  PageHeader, Card, CardHead, StatCard, Pill, StatusDot
} from "@/components/ui/primitives";
import type { AgentStatus, AgentRunStatus, PillVariant } from "@/lib/db/types";

const STATUS_PILL: Record<AgentRunStatus, PillVariant> = {
  live: "pos",
  queued: "blue",
  review: "amber",
  draft: "muted"
};

const TIER_META: Record<string, { sub: string; icon: React.ReactNode }> = {
  External: { sub: "Sensing — scan the market and competitors", icon: <Radio size={14} /> },
  Internal: { sub: "Deciding — rank opportunities and signals", icon: <Cpu size={14} /> },
  Execution: { sub: "Executing — compose, coach, and plan delivery", icon: <Zap size={14} /> },
  Learning: { sub: "Learning — grade predictions and reweight sources", icon: <GraduationCap size={14} /> }
};

const TIER_ORDER = ["External", "Internal", "Execution", "Learning"];

function AgentCard({ ag }: { ag: AgentStatus }) {
  return (
    <div className="card card-pad" style={{ boxShadow: "none", background: "var(--surface-2)", display: "flex", flexDirection: "column", gap: 10 }}>
      <div className="row-between">
        <div className="row gap-8" style={{ minWidth: 0 }}>
          <StatusDot status={ag.status} pulse />
          <span className="fs-13 fw-650" style={{ lineHeight: 1.2 }}>{ag.name}</span>
        </div>
        <Pill variant={STATUS_PILL[ag.status]}>{ag.status}</Pill>
      </div>

      <div className="fs-11 text-faint">{ag.tier} · {ag.cadence}</div>

      <div className="col" style={{ gap: 6 }}>
        <div className="fs-12" style={{ color: "var(--muted)", lineHeight: 1.45 }}>{ag.job}</div>
        <div className="row gap-6" style={{ alignItems: "baseline" }}>
          <span className="eyebrow">Output</span>
          <span className="fs-12" style={{ color: "var(--muted)", lineHeight: 1.45 }}>{ag.output}</span>
        </div>
      </div>

      <div className="row-between" style={{ marginTop: "auto", paddingTop: 8, borderTop: "1px solid var(--border)" }}>
        <span className="fs-11 text-faint row gap-6"><Clock size={11} /> last run <span className="mono" style={{ color: "var(--text)" }}>{ag.lastRun}</span></span>
        <span className="fs-11 text-faint">runs today <span className="mono" style={{ color: "var(--text)" }}>{ag.runsToday}</span></span>
      </div>
    </div>
  );
}

export default async function AgentsPage() {
  const [fleet, runLog] = await Promise.all([db.getAgentFleet(), db.getRunLog()]);

  const liveCount = fleet.filter((a) => a.status === "live").length;
  const runsToday = fleet.reduce((sum, a) => sum + a.runsToday, 0);
  const needsAttention = fleet.filter((a) => a.status === "review" || a.status === "draft").length;

  const byTier = TIER_ORDER
    .map((tier) => ({ tier, agents: fleet.filter((a) => a.tier === tier) }))
    .filter((g) => g.agents.length > 0);

  return (
    <div className="page">
      <PageHeader
        title="Agents"
        desc="The Claude/Codex agent backend — sensing, deciding, executing, learning."
      />

      <div className="grid grid-3" style={{ marginBottom: 16 }}>
        <StatCard
          label="Agents live"
          value={String(liveCount)}
          meta={`of ${fleet.length} in fleet`}
          icon={<Activity size={15} />}
          accent
        />
        <StatCard
          label="Runs today"
          value={String(runsToday)}
          meta="across all tiers"
          icon={<Zap size={15} />}
        />
        <StatCard
          label="Needs review"
          value={String(needsAttention)}
          meta="awaiting approval or draft"
          icon={<AlertCircle size={15} />}
          delta={needsAttention > 0 ? { value: "attention", direction: "flat" } : undefined}
        />
      </div>

      {byTier.map(({ tier, agents }) => {
        const meta = TIER_META[tier];
        const cols = Math.min(agents.length, 3) || 1;
        return (
          <Card className="card-pad" key={tier} style={{ marginBottom: 16 }}>
            <div className="row-between" style={{ marginBottom: 14 }}>
              <div className="row gap-8">
                <span className="stat-ico accent">{meta?.icon}</span>
                <div>
                  <span className="section-title">{tier}</span>
                  <div className="card-sub">{meta?.sub}</div>
                </div>
              </div>
              <span className="fs-11 text-faint">{agents.length} agent{agents.length === 1 ? "" : "s"}</span>
            </div>
            <div className="grid" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0,1fr))`, gap: 12 }}>
              {agents.map((ag) => <AgentCard key={ag.id} ag={ag} />)}
            </div>
          </Card>
        );
      })}

      <Card>
        <CardHead title="Recent runs" sub="Live activity stream from the agent backend"
          right={<span className="pill pill-accent"><StatusDot status="live" pulse /> streaming</span>} />
        <div className="card-body">
          <div className="feed">
            {runLog.map((r) => (
              <div className="feed-line" key={r.id}>
                <span className="feed-time">{r.time}</span>
                <span className="feed-tag">{r.agent}</span>
                <span className={r.level === "warn" ? "text-amber" : r.level === "ok" ? "text-accent" : "text-muted"}>
                  {r.message}
                </span>
              </div>
            ))}
          </div>
        </div>
      </Card>
    </div>
  );
}
