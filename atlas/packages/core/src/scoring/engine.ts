import type {
  DimensionScores,
  PriorityInputs,
  ScoreInput,
  ScoreOutput,
  ScoreRationale,
  ScoreWeights,
} from "./types";
import { TIER_WEIGHTS, assertWeightsValid } from "./weights";

/** Pill thresholds (docs/10). */
function band(overall: number): ScoreRationale["band"] {
  if (overall >= 80) return "green";
  if (overall >= 65) return "amber";
  return "red";
}

/** Clamp + round-to-2dp utility. */
function r2(n: number): number {
  return Math.round(n * 100) / 100;
}

function clamp01x100(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, n));
}

function sanitizeDimensions(d: DimensionScores): DimensionScores {
  return {
    icp: clamp01x100(d.icp),
    opportunity: clamp01x100(d.opportunity),
    budget: clamp01x100(d.budget),
    aiReadiness: clamp01x100(d.aiReadiness),
    automationPotential: clamp01x100(d.automationPotential),
  };
}

/**
 * Recency boost for the priority blend. Fresh signals (â‰¤ 7d) get the full 100;
 * decays linearly to 0 by 90 days. No signal â†’ 0.
 */
function recencyBoost(lastAt: number | null | undefined): number {
  if (!lastAt) return 0;
  const ageDays = (Date.now() - lastAt) / (1000 * 60 * 60 * 24);
  if (ageDays <= 7) return 100;
  if (ageDays >= 90) return 0;
  return clamp01x100(100 * (1 - (ageDays - 7) / (90 - 7)));
}

/**
 * Reachability: hasEmail and decisionMakerFound each contribute up to 50.
 */
function reachability(p: PriorityInputs): number {
  return (p.hasEmail ? 50 : 0) + (p.decisionMakerFound ? 50 : 0);
}

/**
 * The scoring engine.
 *
 * Composite (per-tier weighted):
 *   overall = Î£ dimension_i Ã— weight_i[tier]
 *
 * Priority blend (docs/05):
 *   priority = 0.6*overall + 0.2*recencyBoost + 0.2*reachability
 *
 * Pure, deterministic, no I/O. Returns the full rationale so the engine's
 * decisions are auditable.
 */
export function scoreLead(input: ScoreInput): ScoreOutput {
  const weights: ScoreWeights = input.weightsOverride ?? TIER_WEIGHTS[input.tier];
  assertWeightsValid(weights);
  const dims = sanitizeDimensions(input.dimensions);

  const contributions: ScoreRationale["contributions"] = {
    icp: dims.icp * weights.icp,
    opportunity: dims.opportunity * weights.opportunity,
    budget: dims.budget * weights.budget,
    aiReadiness: dims.aiReadiness * weights.aiReadiness,
    automationPotential: dims.automationPotential * weights.automationPotential,
  };

  const overall = clamp01x100(
    contributions.icp +
      contributions.opportunity +
      contributions.budget +
      contributions.aiReadiness +
      contributions.automationPotential,
  );

  const rec = recencyBoost(input.priority.lastBuyingSignalAt ?? null);
  const reach = reachability(input.priority);
  const priority = clamp01x100(0.6 * overall + 0.2 * rec + 0.2 * reach);

  return {
    overall: r2(overall),
    priority: r2(priority),
    dimensions: dims,
    rationale: {
      contributions: {
        icp: r2(contributions.icp),
        opportunity: r2(contributions.opportunity),
        budget: r2(contributions.budget),
        aiReadiness: r2(contributions.aiReadiness),
        automationPotential: r2(contributions.automationPotential),
      },
      weights,
      band: band(overall),
      priorityComponents: {
        overall: r2(overall),
        recency: r2(rec),
        reachability: r2(reach),
      },
    },
  };
}
