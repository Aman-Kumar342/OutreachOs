import { Inject, Injectable, Logger } from "@nestjs/common";
import { and, asc, eq, lt, like, or, sql } from "drizzle-orm";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { schema } from "@atlas/db";

export interface LinkedinWindow {
  enabled: boolean;
  days: number[]; // ISO weekdays 1=Mon..7=Sun
  startHour: number;
  endHour: number;
  timezone: string;
}
export interface LinkedinWarmup {
  enabled: boolean;
  startConnects: number;
  startMessages: number;
  startViews: number; // day-0 daily READ (search/profile) cap
  rampPerDay: number;
}
export interface LinkedinJitter {
  minGapSeconds: number; // between WRITE actions (connect/message) — slow + human
  maxGapSeconds: number;
  readMinGapSeconds: number; // between READ actions (search/profile) — shorter, still spaced
  readMaxGapSeconds: number;
}
export interface LinkedinBreaker {
  pauseOnConnectionLimit: boolean;
  pauseOnAuthError: boolean;
  autoResumeRateLimitNextDay: boolean; // rate-limit pauses lift on the daily reset; auth/checkpoint need a human
}
export interface LinkedinPolicy {
  window: LinkedinWindow;
  warmup: LinkedinWarmup;
  jitter: LinkedinJitter;
  breaker: LinkedinBreaker;
}

const DEFAULT: LinkedinPolicy = {
  window: { enabled: true, days: [1, 2, 3, 4, 5], startHour: 9, endHour: 17, timezone: "America/New_York" },
  warmup: { enabled: true, startConnects: 5, startMessages: 8, startViews: 20, rampPerDay: 3 },
  jitter: { minGapSeconds: 90, maxGapSeconds: 600, readMinGapSeconds: 8, readMaxGapSeconds: 25 },
  breaker: { pauseOnConnectionLimit: true, pauseOnAuthError: true, autoResumeRateLimitNextDay: true },
};

/** READ actions (search/profile) are capped too — they're LinkedIn's most-watched surface. */
export type LiAction = "connect" | "message" | "view";

/**
 * L2 — the LinkedIn guardrail. EVERY LinkedIn action (read OR write) must pass through
 * checkAndReserve and report errors via recordError. Atomic per-account reservation under a
 * FOR UPDATE row lock (active-hours window + warm-up-ramped daily cap), jittered spacing, and a
 * circuit-breaker that pauses on connection-limit / auth / checkpoint. Config lives in
 * organizations.settings.linkedin; per-account ceilings + counters on the linkedin_accounts row.
 */
@Injectable()
export class LinkedinPolicyService {
  private readonly logger = new Logger(LinkedinPolicyService.name);

  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  async getPolicy(orgId: string): Promise<LinkedinPolicy> {
    const [org] = await this.db
      .select({ settings: schema.organizations.settings })
      .from(schema.organizations)
      .where(eq(schema.organizations.id, orgId))
      .limit(1);
    const stored = ((org?.settings as Record<string, unknown>)?.linkedin ?? {}) as Partial<LinkedinPolicy>;
    return {
      window: { ...DEFAULT.window, ...(stored.window ?? {}) },
      warmup: { ...DEFAULT.warmup, ...(stored.warmup ?? {}) },
      jitter: { ...DEFAULT.jitter, ...(stored.jitter ?? {}) },
      breaker: { ...DEFAULT.breaker, ...(stored.breaker ?? {}) },
    };
  }

  async updatePolicy(orgId: string, patch: Partial<LinkedinPolicy>): Promise<LinkedinPolicy> {
    const cur = await this.getPolicy(orgId);
    const next: LinkedinPolicy = {
      window: { ...cur.window, ...(patch.window ?? {}) },
      warmup: { ...cur.warmup, ...(patch.warmup ?? {}) },
      jitter: { ...cur.jitter, ...(patch.jitter ?? {}) },
      breaker: { ...cur.breaker, ...(patch.breaker ?? {}) },
    };
    await this.db
      .update(schema.organizations)
      .set({ settings: sql`COALESCE(${schema.organizations.settings}, '{}'::jsonb) || ${JSON.stringify({ linkedin: next })}::jsonb` })
      .where(eq(schema.organizations.id, orgId));
    return next;
  }

  /** Per-account caps + today's usage for the Accounts/Guardrails UI. */
  async accountsStatus(orgId: string) {
    const policy = await this.getPolicy(orgId);
    const rows = await this.db
      .select()
      .from(schema.linkedinAccounts)
      .where(eq(schema.linkedinAccounts.organizationId, orgId))
      .orderBy(asc(schema.linkedinAccounts.createdAt));
    const today = todayStr(policy.window.timezone);
    return rows.map((a) => {
      const fresh = a.sentDate === today;
      const usable = a.status === "active";
      const ageDays = a.createdAt ? Math.floor((Date.now() - new Date(a.createdAt as any).getTime()) / 86_400_000) : 999;
      return {
        id: a.id,
        name: a.name ?? a.providerAccountId,
        profileUrl: a.profileUrl,
        status: a.status,
        usable, // false for paused/warming/error — the caps below are 0 in that case
        lastError: a.lastError,
        ageDays,
        connectsToday: fresh ? a.connectsToday : 0,
        msgsToday: fresh ? a.msgsToday : 0,
        viewsToday: fresh ? a.viewsToday : 0,
        effectiveConnectCap: usable ? effectiveCap(a.connectCap, "connect", ageDays, policy.warmup) : 0,
        effectiveMsgCap: usable ? effectiveCap(a.msgCap, "message", ageDays, policy.warmup) : 0,
        effectiveViewCap: usable ? effectiveCap(a.viewCap, "view", ageDays, policy.warmup) : 0,
        connectCeiling: a.connectCap,
        msgCeiling: a.msgCap,
        viewCeiling: a.viewCap,
      };
    });
  }

  /**
   * Best account to act from: an active one (least-used), else a rate-limit-paused one whose
   * counters are stale (the next checkAndReserve will auto-resume it). Auth/checkpoint pauses
   * are never surfaced (they need a human).
   */
  async pickAccount(orgId: string): Promise<{ id: string } | null> {
    const policy = await this.getPolicy(orgId);
    const today = todayStr(policy.window.timezone);
    // STABLE single account (oldest active), NOT usage-load-balanced: the sidecar binds ONE OS-level
    // LinkedIn identity, so all actions must hit one row or the per-row caps under-count the real
    // account. Multi-account needs per-account sidecar sessions (not yet supported).
    const [active] = await this.db
      .select({ id: schema.linkedinAccounts.id })
      .from(schema.linkedinAccounts)
      .where(and(eq(schema.linkedinAccounts.organizationId, orgId), eq(schema.linkedinAccounts.status, "active")))
      .orderBy(asc(schema.linkedinAccounts.createdAt))
      .limit(1);
    if (active) return active;
    if (!policy.breaker.autoResumeRateLimitNextDay) return null;
    const [resumable] = await this.db
      .select({ id: schema.linkedinAccounts.id })
      .from(schema.linkedinAccounts)
      .where(and(
        eq(schema.linkedinAccounts.organizationId, orgId),
        eq(schema.linkedinAccounts.status, "paused"),
        or(lt(schema.linkedinAccounts.sentDate, today), sql`${schema.linkedinAccounts.sentDate} is null`),
        like(schema.linkedinAccounts.lastError, "rate_limit:%"),
      ))
      .limit(1);
    return resumable ?? null;
  }

  /**
   * Register the bound LinkedIn identity as an `active` linkedin_accounts row — WITHOUT this row every
   * action no-ops (`pickAccount` returns null → scout/approve report no_active_account). Idempotent on
   * (org, providerAccountId); the caller passes the `whoami` self so we record the real logged-in
   * identity. An existing row is returned untouched (never clobbers a deliberate pause).
   */
  async registerAccount(
    orgId: string,
    self: { public_identifier?: string | null; full_name?: string | null } | null,
    overrides?: { providerAccountId?: string; name?: string; profileUrl?: string },
  ): Promise<{ ok: boolean; created?: boolean; account?: { id: string; name: string | null; status: string }; error?: string }> {
    const providerAccountId = (overrides?.providerAccountId || self?.public_identifier || "").trim();
    if (!providerAccountId) return { ok: false, error: "no_public_identifier" };
    const name = overrides?.name || self?.full_name || providerAccountId;
    const profileUrl = overrides?.profileUrl || `https://www.linkedin.com/in/${providerAccountId}`;
    const inserted = await this.db
      .insert(schema.linkedinAccounts)
      .values({ organizationId: orgId, provider: "cli", providerAccountId, name, profileUrl, status: "active" })
      .onConflictDoNothing({ target: [schema.linkedinAccounts.organizationId, schema.linkedinAccounts.providerAccountId] })
      .returning({ id: schema.linkedinAccounts.id, name: schema.linkedinAccounts.name, status: schema.linkedinAccounts.status });
    if (inserted.length > 0) return { ok: true, created: true, account: inserted[0] };
    const [existing] = await this.db
      .select({ id: schema.linkedinAccounts.id, name: schema.linkedinAccounts.name, status: schema.linkedinAccounts.status })
      .from(schema.linkedinAccounts)
      .where(and(eq(schema.linkedinAccounts.organizationId, orgId), eq(schema.linkedinAccounts.providerAccountId, providerAccountId)))
      .limit(1);
    return { ok: true, created: false, account: existing };
  }

  /**
   * Atomically reserve ONE action against the account's window + warm-up-ramped daily cap, under
   * a FOR UPDATE row lock so concurrent actions can't overspend. Returns {ok:false, reason} without
   * incrementing on a block.
   */
  async checkAndReserve(orgId: string, accountId: string, action: LiAction): Promise<ReserveResult> {
    const policy = await this.getPolicy(orgId);
    const tz = policy.window.timezone;
    return await this.db.transaction(async (tx) => {
      const [a] = await tx
        .select()
        .from(schema.linkedinAccounts)
        .where(and(eq(schema.linkedinAccounts.organizationId, orgId), eq(schema.linkedinAccounts.id, accountId)))
        .for("update")
        .limit(1);
      if (!a) return { ok: false, reason: "no_account" } as ReserveResult;

      // Daily roll-over (in the account's timezone): reset counters; lift a rate-limit pause.
      const today = todayStr(tz);
      let status = a.status;
      let connectsToday = a.connectsToday;
      let msgsToday = a.msgsToday;
      let viewsToday = a.viewsToday;
      let lastError = a.lastError;
      if (a.sentDate !== today) {
        connectsToday = 0; msgsToday = 0; viewsToday = 0;
        if (status === "paused" && policy.breaker.autoResumeRateLimitNextDay && (a.lastError ?? "").startsWith("rate_limit:")) {
          status = "active";
          lastError = null;
        }
      }

      const persist = (extra: Record<string, unknown> = {}) =>
        tx.update(schema.linkedinAccounts)
          .set({ status, connectsToday, msgsToday, viewsToday, sentDate: today, lastError, updatedAt: new Date(), ...extra })
          .where(eq(schema.linkedinAccounts.id, accountId));

      if (status !== "active") {
        await persist();
        return { ok: false, reason: status === "paused" ? "account_paused" : `status_${status}` } as ReserveResult;
      }

      const delay = nextOpenDelayMs(new Date(), policy.window);
      if (delay > 0) {
        await persist();
        return { ok: false, reason: "outside_window", nextAtMs: Date.now() + delay } as ReserveResult;
      }

      const ageDays = a.createdAt ? Math.floor((Date.now() - new Date(a.createdAt as any).getTime()) / 86_400_000) : 999;
      const ceiling = action === "connect" ? a.connectCap : action === "message" ? a.msgCap : a.viewCap;
      const cap = effectiveCap(ceiling, action, ageDays, policy.warmup);
      const used = action === "connect" ? connectsToday : action === "message" ? msgsToday : viewsToday;
      if (used >= cap) {
        await persist();
        return { ok: false, reason: "daily_cap", cap } as ReserveResult;
      }

      if (action === "connect") connectsToday = used + 1;
      else if (action === "message") msgsToday = used + 1;
      else viewsToday = used + 1;
      await persist({ lastSentAt: new Date() });
      return { ok: true, remaining: cap - (used + 1), cap } as ReserveResult;
    });
  }

  /** Circuit-breaker — transactional + priority-ordered so an auth pause is never downgraded. */
  async recordError(orgId: string, accountId: string, errorType: string): Promise<void> {
    const policy = await this.getPolicy(orgId);
    let pause: { tag: string } | null = null;
    if (errorType === "connection_limit" && policy.breaker.pauseOnConnectionLimit) pause = { tag: "rate_limit" };
    else if ((errorType === "authentication" || errorType === "checkpoint_challenge") && policy.breaker.pauseOnAuthError) pause = { tag: "auth" };

    await this.db.transaction(async (tx) => {
      const [a] = await tx
        .select()
        .from(schema.linkedinAccounts)
        .where(and(eq(schema.linkedinAccounts.organizationId, orgId), eq(schema.linkedinAccounts.id, accountId)))
        .for("update")
        .limit(1);
      if (!a) return;
      if (pause) {
        // NEVER downgrade an existing auth/checkpoint pause to a rate_limit tag (auth needs a human).
        const authPaused = a.status === "paused" && (a.lastError ?? "").startsWith("auth:");
        if (pause.tag === "rate_limit" && authPaused) {
          this.logger.warn(`LinkedIn account ${accountId} kept auth-paused; ignored later ${pause.tag}: ${errorType}`);
          return;
        }
        await tx.update(schema.linkedinAccounts)
          .set({ status: "paused", lastError: `${pause.tag}: ${errorType}`, updatedAt: new Date() })
          .where(eq(schema.linkedinAccounts.id, accountId));
        this.logger.warn(`LinkedIn account ${accountId} PAUSED (${pause.tag}: ${errorType})`);
      } else {
        // A non-pausing error must not clobber an active pause's tag (would break auto-resume routing).
        await tx.update(schema.linkedinAccounts)
          .set({ lastError: a.status === "paused" ? a.lastError : errorType, updatedAt: new Date() })
          .where(eq(schema.linkedinAccounts.id, accountId));
      }
    });
  }

  /** Jittered delay before the NEXT action — short for reads, slow+human for writes. */
  nextActionDelayMs(policy: LinkedinPolicy, action: LiAction = "connect"): number {
    const j = policy.jitter;
    const [lo, hi] = action === "view" ? [j.readMinGapSeconds, j.readMaxGapSeconds] : [j.minGapSeconds, j.maxGapSeconds];
    const span = Math.max(0, hi - lo);
    return Math.round((lo + Math.random() * span) * 1000);
  }
}

export type ReserveResult =
  | { ok: true; remaining: number; cap: number }
  | { ok: false; reason: string; nextAtMs?: number; cap?: number };

/** Today's date in the given IANA timezone (so the daily cap rolls over at LOCAL midnight). */
function todayStr(timezone: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function effectiveCap(ceiling: number, action: LiAction, ageDays: number, w: LinkedinWarmup): number {
  if (!w.enabled) return ceiling;
  const start = action === "connect" ? w.startConnects : action === "message" ? w.startMessages : w.startViews;
  const ramped = start + w.rampPerDay * Math.max(0, ageDays);
  return Math.max(0, Math.min(ceiling, ramped));
}

// ---- active-hours window (tz-aware) ----
function tzParts(date: Date, timezone: string): { weekday: number; hour: number } {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: timezone, hour12: false, weekday: "short", hour: "2-digit" }).formatToParts(date);
  const wd = parts.find((p) => p.type === "weekday")?.value ?? "Mon";
  const hh = parts.find((p) => p.type === "hour")?.value ?? "0";
  const map: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
  let hour = parseInt(hh, 10);
  if (hour === 24) hour = 0;
  return { weekday: map[wd] ?? 1, hour };
}
function isOpenAt(date: Date, w: LinkedinWindow): boolean {
  const { weekday, hour } = tzParts(date, w.timezone);
  return w.days.includes(weekday) && hour >= w.startHour && hour < w.endHour;
}
function nextOpenDelayMs(now: Date, w: LinkedinWindow): number {
  if (!w.enabled || !w.days.length || w.startHour >= w.endHour) return 0;
  if (isOpenAt(now, w)) return 0;
  let cursor = new Date(now);
  cursor.setMinutes(0, 0, 0);
  cursor = new Date(cursor.getTime() + 3_600_000);
  for (let i = 0; i < 24 * 8; i++) {
    if (isOpenAt(cursor, w)) return Math.max(60_000, cursor.getTime() - now.getTime());
    cursor = new Date(cursor.getTime() + 3_600_000);
  }
  return 3_600_000;
}
