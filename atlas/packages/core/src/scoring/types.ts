import type { Tier } from "../tiering/types";

/** Each dimension is on a 0..100 scale. */
export interface DimensionScores {
  icp: number;
  opportunity: number;
  budget: number;
  aiReadiness: number;
  automationPotential: number;
}

/** Weights are fractions in [0,1] that MUST sum to 1.0 per tier. */
export interface ScoreWeights {
  icp: number;
  opportunity: number;
  budget: number;
  aiReadiness: number;
  automationPotential: number;
}

/** Inputs used only for the priority blend. */
export interface PriorityInputs {
  /** Most recent buying-signal timestamp (ms epoch). Older = lower boost. */
  lastBuyingSignalAt?: number | null;
  hasEmail: boolean;
  decisionMakerFound: boolean;
}

export interface ScoreInput {
  tier: Tier;
  dimensions: DimensionScores;
  priority: PriorityInputs;
  /** Allows callers to override (e.g. for tests or per-org tuning). */
  weightsOverride?: ScoreWeights;
}

export interface ScoreRationale {
  /** Per-dimension contribution to overall (in points). */
  contributions: Record<keyof DimensionScores, number>;
  /** Weights actually applied. */
  weights: ScoreWeights;
  /** "green" | "amber" | "red" â€” for UI pills. */
  band: "green" | "amber" | "red";
  /** Priority decomposition (overall+recency+reachability). */
  priorityComponents: { overall: number; recency: number; reachability: number };
}

export interface ScoreOutput {
  overall: number;
  priority: number;
  /** Echoed for direct denormalization onto the leads row. */
  dimensions: DimensionScores;
  rationale: ScoreRationale;
}
