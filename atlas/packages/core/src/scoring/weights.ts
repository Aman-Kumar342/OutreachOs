import type { Tier } from "../tiering/types";
import type { ScoreWeights } from "./types";

/**
 * LOCKED per-tier weight distributions (docs/05).
 * Each row MUST sum to exactly 1.0 â€” enforced by assertWeightsValid().
 */
export const TIER_WEIGHTS: Record<Tier, ScoreWeights> = {
  A: {
    budget: 0.3,
    opportunity: 0.25,
    icp: 0.2,
    aiReadiness: 0.15,
    automationPotential: 0.1,
  },
  B: {
    opportunity: 0.3,
    icp: 0.25,
    budget: 0.2,
    automationPotential: 0.15,
    aiReadiness: 0.1,
  },
  C: {
    automationPotential: 0.35,
    opportunity: 0.3,
    icp: 0.2,
    budget: 0.1,
    aiReadiness: 0.05,
  },
  D: {
    automationPotential: 0.4,
    opportunity: 0.3,
    icp: 0.2,
    budget: 0.05,
    aiReadiness: 0.05,
  },
};

/** Throws if a weight set doesn't sum to ~1.0 (tolerance 1e-6). */
export function assertWeightsValid(weights: ScoreWeights): void {
  const sum =
    weights.icp +
    weights.opportunity +
    weights.budget +
    weights.aiReadiness +
    weights.automationPotential;
  if (Math.abs(sum - 1) > 1e-6) {
    throw new Error(
      `Invalid scoring weights: must sum to 1.0, got ${sum.toFixed(6)}`,
    );
  }
}

// Sanity-check at module load â€” fail fast if anyone edits the table wrong.
for (const tier of ["A", "B", "C", "D"] as const) {
  assertWeightsValid(TIER_WEIGHTS[tier]);
}
