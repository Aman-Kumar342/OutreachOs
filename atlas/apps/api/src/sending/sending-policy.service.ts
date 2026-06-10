import { Inject, Injectable, Logger } from "@nestjs/common";
import { and, eq, gte, like, sql } from "drizzle-orm";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { schema } from "@atlas/db";

export interface SendingWindow {
  enabled: boolean;
  /** ISO weekdays allowed (1 = Mon … 7 = Sun). */
  days: number[];
  /** Inclusive start hour, exclusive end hour, in `timezone` (0–24). */
  startHour: number;
  endHour: number;
  timezone: string;
}

export interface BounceGuard {
  enabled: boolean;
  /** Pause sending if the recent bounce rate exceeds this (0–1). */
  maxBounceRate: number;
  /** Don't act until at least this many sends in the sample window. */
  minSample: number;
  /** Lookback for the bounce sample, in hours. */
  windowHours: number;
  /** When breached, auto-pause all active mailboxes. */
  pauseOnBreach: boolean;
}

export interface OutreachPolicy {
  sendingWindow: SendingWindow;
  bounceGuard: BounceGuard;
}

const DEFAULT_POLICY: OutreachPolicy = {
  sendingWindow: { enabled: false, days: [1, 2, 3, 4, 5], startHour: 8, endHour: 18, timezone: "America/New_York" },
  bounceGuard: { enabled: true, maxBounceRate: 0.08, minSample: 20, windowHours: 24, pauseOnBreach: true },
};

/**
 * Deliverability guardrails: WHEN we may send (business-hours sending windows)
 * and a circuit-breaker that pauses mailboxes when the bounce rate spikes.
 * Config lives in organizations.settings.outreach (no extra table).
 */
@Injectable()
export class SendingPolicyService {
  private readonly logger = new Logger(SendingPolicyService.name);

  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  async getPolicy(orgId: string): Promise<OutreachPolicy> {
    const [org] = await this.db
      .select({ settings: schema.organizations.settings })
      .from(schema.organizations)
      .where(eq(schema.organizations.id, orgId))
      .limit(1);
    const stored = ((org?.settings as Record<string, unknown>)?.outreach ?? {}) as Partial<OutreachPolicy>;
    return {
      sendingWindow: { ...DEFAULT_POLICY.sendingWindow, ...(stored.sendingWindow ?? {}) },
      bounceGuard: { ...DEFAULT_POLICY.bounceGuard, ...(stored.bounceGuard ?? {}) },
    };
  }

  async updatePolicy(orgId: string, patch: Partial<OutreachPolicy>): Promise<OutreachPolicy> {
    const current = await this.getPolicy(orgId);
    const next: OutreachPolicy = {
      sendingWindow: { ...current.sendingWindow, ...(patch.sendingWindow ?? {}) },
      bounceGuard: { ...current.bounceGuard, ...(patch.bounceGuard ?? {}) },
    };
    // Merge into the existing settings jsonb without clobbering other keys.
    await this.db
      .update(schema.organizations)
      .set({ settings: sql`COALESCE(${schema.organizations.settings}, '{}'::jsonb) || ${JSON.stringify({ outreach: next })}::jsonb` })
      .where(eq(schema.organizations.id, orgId));
    return next;
  }

  // ---- sending window ------------------------------------------------------

  /** Components of `date` in a given IANA timezone. */
  private tzParts(date: Date, timezone: string): { weekday: number; hour: number } {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone, hour12: false, weekday: "short", hour: "2-digit",
    }).formatToParts(date);
    const wd = parts.find((p) => p.type === "weekday")?.value ?? "Mon";
    const hh = parts.find((p) => p.type === "hour")?.value ?? "0";
    const map: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
    let hour = parseInt(hh, 10);
    if (hour === 24) hour = 0; // some locales render midnight as "24"
    return { weekday: map[wd] ?? 1, hour };
  }

  private isOpenAt(date: Date, w: SendingWindow): boolean {
    const { weekday, hour } = this.tzParts(date, w.timezone);
    return w.days.includes(weekday) && hour >= w.startHour && hour < w.endHour;
  }

  /**
   * 0 if we may send now; otherwise ms until the next open hour boundary.
   * Resolves to the hour (fine for cold email). Falls back to +1h on weird config.
   */
  nextOpenDelayMs(now: Date, w: SendingWindow): number {
    if (!w.enabled) return 0;
    if (!w.days.length || w.startHour >= w.endHour) return 0; // misconfigured → don't block
    if (this.isOpenAt(now, w)) return 0;
    // Step by a FIXED absolute hour from the next hour boundary (timezone-agnostic — immune to the
    // server's local DST; isOpenAt still evaluates against w.timezone).
    let cursor = new Date(now);
    cursor.setMinutes(0, 0, 0);
    cursor = new Date(cursor.getTime() + 3_600_000);
    for (let i = 0; i < 24 * 8; i++) {
      if (this.isOpenAt(cursor, w)) return Math.max(60_000, cursor.getTime() - now.getTime());
      cursor = new Date(cursor.getTime() + 3_600_000);
    }
    return 3_600_000;
  }

  // ---- bounce guardrail ----------------------------------------------------

  /** Recent EMAIL outbound bounce sample for the org. Excludes 'failed' (transport errors,
   * not bounces) from the denominator and LinkedIn DMs (channel != 'email') entirely. */
  async bounceStats(orgId: string, windowHours: number): Promise<{ sent: number; bounced: number; rate: number }> {
    const since = new Date(Date.now() - windowHours * 3_600_000);
    const [row] = await this.db
      .select({
        sent: sql<number>`count(*) filter (where ${schema.emails.status} is distinct from 'failed')::int`,
        bounced: sql<number>`count(*) filter (where ${schema.emails.status} = 'bounced')::int`,
      })
      .from(schema.emails)
      .where(and(
        eq(schema.emails.organizationId, orgId),
        eq(schema.emails.direction, "outbound"),
        eq(schema.emails.channel, "email"),
        gte(schema.emails.createdAt, since),
      ));
    const sent = Number(row?.sent ?? 0);
    const bounced = Number(row?.bounced ?? 0);
    return { sent, bounced, rate: sent > 0 ? bounced / sent : 0 };
  }

  /** True if sending should be halted right now (and pauses mailboxes if configured). When the
   * rate has recovered, auto-resumes any mailboxes that WE paused (so an incident self-heals). */
  async bounceGuardTripped(orgId: string): Promise<{ tripped: boolean; rate: number; sample: number }> {
    const { bounceGuard: g } = await this.getPolicy(orgId);
    if (!g.enabled) return { tripped: false, rate: 0, sample: 0 };
    const { sent, bounced, rate } = await this.bounceStats(orgId, g.windowHours);
    if (sent < g.minSample || rate <= g.maxBounceRate) {
      await this.resumeAutoPausedMailboxes(orgId); // bounces aged out of the window → un-pause
      return { tripped: false, rate, sample: sent };
    }
    this.logger.warn(`Bounce guard tripped for org ${orgId}: ${bounced}/${sent} = ${(rate * 100).toFixed(1)}% > ${(g.maxBounceRate * 100).toFixed(1)}%`);
    if (g.pauseOnBreach) await this.pauseActiveMailboxes(orgId, `bounce rate ${(rate * 100).toFixed(1)}%`);
    return { tripped: true, rate, sample: sent };
  }

  /** Pause only ACTIVE mailboxes (warming boxes aren't in the rotation and didn't cause the bounces). */
  private async pauseActiveMailboxes(orgId: string, reason: string): Promise<void> {
    await this.db
      .update(schema.sendingAccounts)
      .set({ status: "paused", lastError: `auto-paused: ${reason}`, updatedAt: new Date() })
      .where(and(eq(schema.sendingAccounts.organizationId, orgId), eq(schema.sendingAccounts.status, "active")));
  }

  /** Re-activate only mailboxes WE auto-paused (lastError marker), leaving manual pauses intact. */
  private async resumeAutoPausedMailboxes(orgId: string): Promise<void> {
    await this.db
      .update(schema.sendingAccounts)
      .set({ status: "active", lastError: null, updatedAt: new Date() })
      .where(and(
        eq(schema.sendingAccounts.organizationId, orgId),
        eq(schema.sendingAccounts.status, "paused"),
        like(schema.sendingAccounts.lastError, "auto-paused:%"),
      ));
  }
}
