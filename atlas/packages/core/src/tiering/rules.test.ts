import { describe, it, expect } from "vitest";
import { classifyTier } from "./rules";

describe("classifyTier â€” precedence", () => {
  it("Tier D â€” no website (highest precedence, even if large)", () => {
    const d = classifyTier({ hasWebsite: false, employeeCount: 50, industry: "dental" });
    expect(d.tier).toBe("D");
    expect(d.rule).toBe("D_no_website");
    expect(d.confidence).toBe(1);
  });

  it("Tier C â€” solo with website", () => {
    const d = classifyTier({ hasWebsite: true, employeeCount: 1 });
    expect(d.tier).toBe("C");
    expect(d.rule).toBe("C_solo_or_creator");
  });

  it("Tier C â€” creator entity types", () => {
    const d = classifyTier({ hasWebsite: true, entityType: "YouTuber" });
    expect(d.tier).toBe("C");
    expect(d.rule).toBe("C_solo_or_creator");
  });

  it("Tier A â€” industry match (dental clinic regardless of mid count)", () => {
    const d = classifyTier({ hasWebsite: true, industry: "Dental Clinic", employeeCount: 25 });
    expect(d.tier).toBe("A");
  });

  it("Tier A â€” employee band 5..200", () => {
    const d = classifyTier({ hasWebsite: true, employeeCount: 24 });
    expect(d.tier).toBe("A");
    expect(d.rule).toBe("A_employee_band");
  });

  it("Tier B â€” small band 2..20 (not solo, not A)", () => {
    const d = classifyTier({ hasWebsite: true, employeeCount: 4 });
    expect(d.tier).toBe("B");
    expect(d.rule).toBe("B_small_band");
  });

  it("Fallback â€” unknown size defaults to B with low confidence", () => {
    const d = classifyTier({ hasWebsite: true });
    expect(d.tier).toBe("B");
    expect(d.rule).toBe("B_default");
    expect(d.confidence).toBeLessThan(0.5);
  });

  it("uses employee_range when employee_count is null (e.g. '11-50')", () => {
    const d = classifyTier({ hasWebsite: true, employeeRange: "11-50" });
    expect(d.tier).toBe("A");
  });
});
