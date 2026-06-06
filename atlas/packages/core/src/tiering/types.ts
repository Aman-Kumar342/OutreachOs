export type Tier = "A" | "B" | "C" | "D";

/**
 * Signals available to the tier classifier. The deterministic core uses what
 * it can; the Lead Discovery Agent fills in `entityType`/inferred fields when
 * counts are missing.
 */
export interface TierSignals {
  hasWebsite: boolean;
  employeeCount?: number | null;
  /** Bucket label from source (e.g. "11-50") when an exact count is unknown. */
  employeeRange?: string | null;
  /** Free-form business kind as understood by Lead Discovery / source data. */
  entityType?: string | null;
  /** Industry / SIC-like tag from source. */
  industry?: string | null;
}

export interface TierDecision {
  tier: Tier;
  /** Which rule fired (audit/explainability). */
  rule: TierRuleId;
  /** 0..1 — 1 = deterministic; <1 = ambiguous, may be refined by agent. */
  confidence: number;
  rationale: string;
}

export type TierRuleId =
  | "D_no_website"
  | "C_solo_or_creator"
  | "A_industry_match"
  | "A_employee_band"
  | "B_small_band"
  | "B_default";
