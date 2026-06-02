---
name: outreachos-opportunity-intelligence
description: Rank Outreach OS offer and market-segment opportunities using external demand, competitor pressure, pricing, agency capability, margin, pipeline, and delivery capacity. Use when deciding what to sell next or updating ICP and offer priorities.
---

# Outreach OS Opportunity Intelligence

Use this skill to turn market signals plus internal capability into ranked revenue pushes.

## Inputs

- `state/system-state.json`
- `state/market-signals.json`
- `state/competitors.json`
- `state/opportunities.json`
- Agency capacity, pricing, services, proof, and goals from the spec or state.

## Scoring Model

Score each offer x segment pair from 0 to 100.

- Demand score: market direction, magnitude, recency, source quality.
- Competition score: lower is better; pricing compression lowers score.
- Margin score: price floor, delivery effort, reuse, proof, support burden.
- Capacity score: onboarding slots, engineering load, time-to-cash.
- Strategic score: supports $30k MRR, raises ACV, creates case studies, avoids saturated categories.

Recommended default:

```txt
overall = demand * 0.30 + competition * 0.20 + margin * 0.20 + capacity * 0.20 + strategic * 0.10
```

For `competition`, invert pressure before scoring: less crowding and less price erosion should score higher.

## Workflow

1. Read all inputs.
2. Generate candidate opportunities from active offers and observed segments.
3. Apply hard filters:
   - Cannot deliver with current capabilities.
   - Violates capacity constraints.
   - Price floor cannot support margin.
   - Compliance risk is unresolved.
4. Score remaining candidates.
5. Rank and assign action:
   - `push`: active sourcing and outreach.
   - `test`: small experiment or pilot.
   - `watch`: monitor until signal strengthens.
   - `deprioritize`: avoid unless bundled or strategic.
6. Write ranked opportunities to `state/opportunities.json`.
7. Create recommendations for the frontend weekly report.

## Output Shape

```json
{
  "id": "opp_...",
  "offer": "Claims Automation",
  "segment": "Insurance agencies",
  "rank": 1,
  "scores": {
    "demand": 86,
    "competition": 68,
    "margin": 88,
    "capacity": 80,
    "strategic": 92,
    "overall": 82
  },
  "priceGuidance": {
    "setup": 10000,
    "monthly": 3000,
    "floorMonthly": 2500
  },
  "recommendedAction": "push",
  "rationale": "short decision summary",
  "risks": [],
  "needsHumanApproval": true,
  "confidence": "medium"
}
```

## Human Approval Gates

Require approval before changing:

- Price floors.
- Guarantees.
- Public positioning.
- High-volume outreach.
- Any recommendation based on low-confidence external data.
