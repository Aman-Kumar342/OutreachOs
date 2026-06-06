import type { Tier } from "@atlas/core";

/**
 * Per-tier priority bases (docs/08). Higher = sooner. Within a tier, the
 * priority score (0..100) breaks ties — added to the tier base.
 *
 *   priority = TIER_BASE[tier] + round(priorityScore)
 *
 * Tier A always outranks Tier B, etc. Starvation of D is prevented by
 * per-tier fair-share concurrency reservations (configured in the worker).
 */
export const TIER_BASE: Record<Tier, number> = {
  A: 4000,
  B: 3000,
  C: 2000,
  D: 1000,
};

/** Fair-share concurrency reservations per tier (sum = 100). */
export const FAIR_SHARE: Record<Tier, number> = {
  A: 50,
  B: 25,
  C: 15,
  D: 10,
};

export function tierPriority(tier: Tier, priorityScore = 0): number {
  const base = TIER_BASE[tier];
  const ps = Math.max(0, Math.min(100, Math.round(priorityScore)));
  return base + ps;
}

/**
 * Resolve worker concurrency per tier from a total worker pool.
 * Used by the worker to enforce fair-share when pulling from the queues.
 */
export function tierConcurrency(totalConcurrency: number): Record<Tier, number> {
  const total = Math.max(1, Math.floor(totalConcurrency));
  return {
    A: Math.max(1, Math.floor((total * FAIR_SHARE.A) / 100)),
    B: Math.max(1, Math.floor((total * FAIR_SHARE.B) / 100)),
    C: Math.max(1, Math.floor((total * FAIR_SHARE.C) / 100)),
    D: Math.max(1, Math.floor((total * FAIR_SHARE.D) / 100)),
  };
}
