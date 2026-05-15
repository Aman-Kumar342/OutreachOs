import { ShieldCheck, AlertTriangle, Clock, TrendingUp, Ban } from "lucide-react";
import { PageHeader, Card, CardHead, StatCard } from "@/components/ui/primitives";
import { linkedinPolicy, type LinkedinPolicy } from "@/lib/atlas/client";
import { LinkedinPolicyEditor } from "./LinkedinPolicyEditor";

export const dynamic = "force-dynamic";

const FALLBACK: LinkedinPolicy = {
  window: { enabled: true, days: [1, 2, 3, 4, 5], startHour: 9, endHour: 17, timezone: "America/New_York" },
  warmup: { enabled: true, startConnects: 5, startMessages: 8, startViews: 20, rampPerDay: 3 },
  jitter: { minGapSeconds: 90, maxGapSeconds: 600, readMinGapSeconds: 8, readMaxGapSeconds: 25 },
  breaker: { pauseOnConnectionLimit: true, pauseOnAuthError: true, autoResumeRateLimitNextDay: true },
};

export default async function LinkedinGuardrailsPage() {
  let policy = FALLBACK;
  let error: string | null = null;
  try {
    policy = (await linkedinPolicy()).policy;
  } catch (e) {
    error = (e as Error).message;
  }

  return (
    <div className="page fade-up">
      <PageHeader
        title="LinkedIn guardrails"
        desc="The ban-safety layer every LinkedIn action passes through — business-hours windows, warm-up-ramped daily caps, jittered spacing, and a circuit-breaker that pauses an account on rate-limit / checkpoint signals. Conservative by default."
        actions={<span className="pill pill-amber"><ShieldCheck size={13} /> protects the account</span>}
      />

      {error && (
        <Card style={{ padding: "10px 14px", marginBottom: 12, borderLeft: "3px solid var(--amber)" }}>
          <div className="row gap-8 fs-12" style={{ color: "var(--muted)" }}>
            <AlertTriangle size={13} style={{ color: "var(--amber)" }} /> {error} — showing defaults; saving needs Atlas reachable.
          </div>
        </Card>
      )}

      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <StatCard label="Window" value={policy.window.enabled ? "On" : "Off"} meta={policy.window.enabled ? `${policy.window.startHour}:00–${policy.window.endHour}:00 ${policy.window.timezone.split("/").pop()}` : "any time"} icon={<Clock size={15} />} accent />
        <StatCard label="Warm-up" value={policy.warmup.enabled ? "Ramping" : "Off"} meta={`+${policy.warmup.rampPerDay}/day to ceiling`} icon={<TrendingUp size={15} />} />
        <StatCard label="Read spacing" value={`${policy.jitter.readMinGapSeconds}–${policy.jitter.readMaxGapSeconds}s`} meta="between search/profile" icon={<Clock size={15} />} />
        <StatCard label="Breaker" value={policy.breaker.pauseOnConnectionLimit ? "Armed" : "Off"} meta="pause on rate-limit / checkpoint" icon={<Ban size={15} />} />
      </div>

      <Card>
        <CardHead title="Policy" sub="Changes apply to the next action. Caps are per account; the effective cap is the lower of this ramp and the account's ceiling." />
        <div className="card-body">
          <LinkedinPolicyEditor initial={policy} disabled={!!error} />
        </div>
      </Card>
    </div>
  );
}
