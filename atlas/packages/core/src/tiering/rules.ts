import type { Tier, TierDecision, TierSignals } from "./types";

/**
 * Entity-type tags that anchor Tier C (solopreneur / creator economy).
 * Lead Discovery / source data populates `entityType`; matches are
 * case-insensitive substring checks.
 */
const TIER_C_ENTITY_TYPES = [
  "creator",
  "youtuber",
  "newsletter",
  "course_creator",
  "course creator",
  "solo_coach",
  "solo coach",
  "podcaster",
  "influencer",
];

/**
 * Industry / entity tags that anchor Tier A regardless of employee count
 * (the seven canonical examples from the PRD).
 */
const TIER_A_INDUSTRIES = [
  "dental",
  "dental clinic",
  "law firm",
  "law",
  "roofing",
  "hvac",
  "real estate",
  "real_estate",
  "marketing agency",
  "medical",
  "medical clinic",
  "clinic",
];

const TIER_A_EMP_MIN = 5;
const TIER_A_EMP_MAX = 200;
const TIER_B_EMP_MAX = 20;

function normalize(s: string | null | undefined): string {
  return (s ?? "").toLowerCase().trim();
}

function includesAny(s: string, needles: readonly string[]): boolean {
  return needles.some((n) => s.includes(n));
}

/**
 * Parse a range like "11-50" / "1-10" / "200+" into a representative count.
 * Used only when employee_count is null.
 */
function parseRange(range: string | null | undefined): number | null {
  if (!range) return null;
  const m = range.match(/(\d+)\s*[-â€“]\s*(\d+)/);
  if (m) {
    const lo = Number(m[1]);
    const hi = Number(m[2]);
    return Math.round((lo + hi) / 2);
  }
  const plus = range.match(/(\d+)\s*\+/);
  if (plus) return Number(plus[1]);
  const single = range.match(/^\s*(\d+)\s*$/);
  if (single) return Number(single[1]);
  return null;
}

/**
 * Deterministic tier classifier. Returns the firing rule + confidence so
 * downstream agents can refine low-confidence decisions.
 *
 * Precedence (per docs/05):
 *   1. D â€” no website
 *   2. C â€” solo/creator entity types (must have website)
 *   3. A â€” industry match OR employee_count in [5,200]
 *   4. B â€” employee_count in [1,20] not matched above
 *   5. Fallback â€” default Tier B, low confidence, flag for review
 */
export function classifyTier(signals: TierSignals): TierDecision {
  // Rule 1 â€” D: no website (highest precedence, regardless of size).
  if (!signals.hasWebsite) {
    return {
      tier: "D",
      rule: "D_no_website",
      confidence: 1,
      rationale: "No website detected â€” website + AI bundle opportunity.",
    };
  }

  const entity = normalize(signals.entityType);
  const industry = normalize(signals.industry);
  const emp =
    typeof signals.employeeCount === "number"
      ? signals.employeeCount
      : parseRange(signals.employeeRange);

  // Rule 2 â€” C: solo / creator economy (has a website but is a 1-person op).
  if (
    (emp === 1 || (entity && includesAny(entity, TIER_C_ENTITY_TYPES))) &&
    signals.hasWebsite
  ) {
    return {
      tier: "C",
      rule: "C_solo_or_creator",
      confidence: emp === 1 ? 1 : 0.85,
      rationale: emp === 1
        ? "Solo operator (1 employee) with online presence."
        : `Creator-economy entity type: ${entity}.`,
    };
  }

  // Rule 3a â€” A: industry match.
  if (industry && includesAny(industry, TIER_A_INDUSTRIES)) {
    return {
      tier: "A",
      rule: "A_industry_match",
      confidence: 0.9,
      rationale: `Industry "${industry}" maps to Tier A.`,
    };
  }

  // Rule 3b â€” A: employee band 5..200.
  if (emp !== null && emp >= TIER_A_EMP_MIN && emp <= TIER_A_EMP_MAX) {
    return {
      tier: "A",
      rule: "A_employee_band",
      confidence: 1,
      rationale: `Employee count ${emp} in Tier A band [5..200].`,
    };
  }

  // Rule 4 â€” B: small-business band 1..20 not already matched.
  if (emp !== null && emp >= 1 && emp <= TIER_B_EMP_MAX) {
    return {
      tier: "B",
      rule: "B_small_band",
      confidence: 1,
      rationale: `Employee count ${emp} in Tier B band [1..20].`,
    };
  }

  // Fallback â€” default B, low confidence, agent should review.
  return {
    tier: "B",
    rule: "B_default",
    confidence: 0.4,
    rationale:
      "No definitive signals â€” defaulted to Tier B; agent fallback recommended.",
  };
}

/** Convenience: typed tier list. */
export const ALL_TIERS: readonly Tier[] = ["A", "B", "C", "D"] as const;
