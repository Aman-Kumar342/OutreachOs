import { ShieldCheck, AlertTriangle, Clock, Activity, Ban } from "lucide-react";
import { PageHeader, Card, CardHead, StatCard } from "@/components/ui/primitives";
import { getSendingPolicy, type OutreachPolicy, type BounceStats } from "@/lib/atlas/client";
import { PolicyEditor } from "./PolicyEditor";

export const dynamic = "force-dynamic";

const FALLBACK: OutreachPolicy = {
  sendingWindow: { enabled: false, days: [1, 2, 3, 4, 5], startHour: 8, endHour: 18, timezone: "America/New_York" },
  bounceGuard: { enabled: true, maxBounceRate: 0.08, minSample: 20, windowHours: 24, pauseOnBreach: true },
};

export default async function GuardrailsPage() {
  let policy: OutreachPolicy = FALLBACK;
  let bounce: BounceStats = { sent: 0, bounced: 0, rate: 0 };
  let error: string | null = null;
  try {
    const data = await getSendingPolicy();
    policy = data.policy;
    bounce = data.bounce;
  } catch (e) {
    error = (e as Error).message;
  }

  const ratePct = `${(bounce.rate * 100).toFixed(1)}%`;
  const overThreshold = bounce.rate > policy.bounceGuard.maxBounceRate && bounce.sent >= policy.bounceGuard.minSample;

  return (
    <div className="page fade-up">
      <PageHeader
        title="Sending guardrails"
        desc="Protect deliverability: only send during business-hours windows, and trip a circuit-breaker that auto-pauses mailboxes when the bounce rate spikes. Enforced on every sequence send."
        actions={<span className="pill pill-amber"><ShieldCheck size={13} /> deliverability</span>}
      />

      {error && (
        <Card style={{ padding: "10px 14px", marginBottom: 12, borderLeft: "3px solid var(--amber)" }}>
          <div className="row gap-8 fs-12" style={{ color: "var(--muted)" }}>
            <AlertTriangle size={13} style={{ color: "var(--amber)" }} /> {error} — showing defaults; saving requires Atlas to be reachable.
          </div>
        </Card>
      )}

      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <StatCard label="Sending window" value={policy.sendingWindow.enabled ? "On" : "Off"} meta={policy.sendingWindow.enabled ? `${policy.sendingWindow.startHour}:00–${policy.sendingWindow.endHour}:00 ${policy.sendingWindow.timezone.split("/").pop()}` : "sends any time"} icon={<Clock size={15} />} accent />
        <StatCard label="Bounce guard" value={policy.bounceGuard.enabled ? "Armed" : "Off"} meta={`pause over ${(policy.bounceGuard.maxBounceRate * 100).toFixed(0)}%`} icon={<Ban size={15} />} />
        <StatCard label="Bounce rate" value={ratePct} meta={`${bounce.bounced}/${bounce.sent} last ${policy.bounceGuard.windowHours}h`} icon={<Activity size={15} />} />
        <StatCard label="Status" value={overThreshold ? "Over limit" : "Healthy"} meta={overThreshold ? "mailboxes auto-paused" : "within limits"} icon={<ShieldCheck size={15} />} />
      </div>

      {overThreshold && (
        <Card style={{ padding: "10px 14px", marginBottom: 12, borderLeft: "3px solid var(--red)" }}>
          <div className="row gap-8 fs-12" style={{ color: "var(--muted)" }}>
            <AlertTriangle size={13} style={{ color: "var(--red)" }} /> Bounce rate {ratePct} exceeds your {(policy.bounceGuard.maxBounceRate * 100).toFixed(0)}% limit. New sends are paused. Fix list quality, then re-activate mailboxes in Mailboxes.
          </div>
        </Card>
      )}

      <Card>
        <CardHead title="Policy" sub="Changes apply to the next scheduled send. Times are evaluated in the chosen timezone." />
        <div className="card-body">
          <PolicyEditor initial={policy} disabled={!!error} />
        </div>
      </Card>
    </div>
  );
}
