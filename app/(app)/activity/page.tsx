import { Activity as ActivityIcon, ShieldCheck, Trophy } from "lucide-react";
import { db } from "@/lib/db";
import { PageHeader, StatCard } from "@/components/ui/primitives";
import RunLogConsole from "./RunLogConsole";

export default async function ActivityPage() {
  const [runLog, fleet, pending] = await Promise.all([
    db.getRunLog(),
    db.getAgentFleet(),
    db.getPendingApprovals(),
  ]);

  const runsToday = fleet.reduce((sum, a) => sum + a.runsToday, 0);
  const winsRecorded = runLog.filter(
    (e) => e.level === "ok" && /win|won|case study/i.test(e.message)
  ).length;

  return (
    <div className="page">
      <PageHeader
        title="Activity"
        desc="Every agent run and state change, newest first."
      />

      <div className="grid grid-3" style={{ marginBottom: 16 }}>
        <StatCard
          label="Runs today"
          value={String(runsToday)}
          meta={`Across ${fleet.length} agents`}
          icon={<ActivityIcon size={15} />}
          accent
          delta={{ value: "+18%", direction: "up" }}
        />
        <StatCard
          label="Approvals raised"
          value={String(pending.length)}
          meta="Awaiting your review"
          icon={<ShieldCheck size={15} />}
          delta={{ value: "2 new", direction: "up" }}
        />
        <StatCard
          label="Wins recorded"
          value={String(winsRecorded)}
          meta="Logged this session"
          icon={<Trophy size={15} />}
          delta={{ value: "flat", direction: "flat" }}
        />
      </div>

      <RunLogConsole entries={runLog} />
    </div>
  );
}
