import { describe, it, expect } from "vitest";
import { scoreLead } from "./engine";
import { TIER_WEIGHTS, assertWeightsValid } from "./weights";

describe("scoring weights", () => {
  it("each tier's weights sum to 1.0", () => {
    for (const tier of ["A", "B", "C", "D"] as const) {
      expect(() => assertWeightsValid(TIER_WEIGHTS[tier])).not.toThrow();
    }
  });
});

describe("scoreLead â€” worked examples from docs/05", () => {
  it("Tier A clinic example â†’ overall 76.0 (amber)", () => {
    const out = scoreLead({
      tier: "A",
      dimensions: {
        budget: 85,
        opportunity: 78,
        icp: 90,
        aiReadiness: 40,
        automationPotential: 70,
      },
      priority: { hasEmail: true, decisionMakerFound: true },
    });
    // 85*.30 + 78*.25 + 90*.20 + 40*.15 + 70*.10 = 76.0
    expect(out.overall).toBeCloseTo(76.0, 2);
    expect(out.rationale.band).toBe("amber");
  });

  it("Tier D restaurant example (no website) â†’ overall 81.9 (green)", () => {
    const out = scoreLead({
      tier: "D",
      dimensions: {
        budget: 40,
        opportunity: 88,
        icp: 75,
        aiReadiness: 10,
        automationPotential: 95,
      },
      priority: { hasEmail: false, decisionMakerFound: false },
    });
    // 95*.40 + 88*.30 + 75*.20 + 40*.05 + 10*.05 = 81.9
    expect(out.overall).toBeCloseTo(81.9, 2);
    expect(out.rationale.band).toBe("green");
    // Tier D greenfield ranks higher than the Tier A example above â€”
    // the desired behavior: automation potential dominates Tier D weighting.
  });
});

describe("scoreLead â€” invariants", () => {
  it("clamps dimensions outside 0..100", () => {
    const out = scoreLead({
      tier: "A",
      dimensions: { budget: 200, opportunity: -10, icp: 50, aiReadiness: 50, automationPotential: 50 },
      priority: { hasEmail: false, decisionMakerFound: false },
    });
    expect(out.dimensions.budget).toBe(100);
    expect(out.dimensions.opportunity).toBe(0);
  });

  it("priority = 0.6*overall when no signals and no reachability", () => {
    const out = scoreLead({
      tier: "A",
      dimensions: { budget: 100, opportunity: 100, icp: 100, aiReadiness: 100, automationPotential: 100 },
      priority: { hasEmail: false, decisionMakerFound: false },
    });
    expect(out.overall).toBe(100);
    expect(out.priority).toBeCloseTo(60, 2);
  });

  it("priority gets full reachability boost when contact + email known", () => {
    const out = scoreLead({
      tier: "B",
      dimensions: { budget: 50, opportunity: 50, icp: 50, aiReadiness: 50, automationPotential: 50 },
      priority: { hasEmail: true, decisionMakerFound: true },
    });
    // overall = 50; priority = .6*50 + .2*0 + .2*100 = 30 + 20 = 50
    expect(out.overall).toBe(50);
    expect(out.priority).toBeCloseTo(50, 2);
  });

  it("rejects invalid weight overrides", () => {
    expect(() =>
      scoreLead({
        tier: "A",
        dimensions: { budget: 50, opportunity: 50, icp: 50, aiReadiness: 50, automationPotential: 50 },
        priority: { hasEmail: true, decisionMakerFound: true },
        weightsOverride: {
          icp: 0.5,
          opportunity: 0.5,
          budget: 0.5,
          aiReadiness: 0,
          automationPotential: 0,
        },
      }),
    ).toThrow(/sum to 1\.0/);
  });
});
