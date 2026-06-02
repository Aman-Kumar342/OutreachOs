---
name: productization
description: Score how productizable an offer is, recommend an L1/L2/L3 level, and gate productization behind a 3-4 shipment floor. Use when deciding whether a repeatedly-shipped offer should switch from bespoke delivery to a templated, fixed-scope package. Updates state/productization.json candidates and, on L1+, flips offer-generator to templated mode and deck-builder to canned-deck mode.
---

# Productization

Decide which offer is ready to stop being custom. Given an offer that has been delivered more than once, this skill scores how productizable it is, recommends a level (none, L1, L2, or L3) against `state/productization.json` levels, and writes or updates that offer's candidate record. The point is to free delivery hours and decouple revenue from headcount without shipping a half-baked package.

This skill is the gate, not the build. It says "ready to productize at L1" or "stay custom for now" with a reason. The actual templating happens downstream: when a candidate reaches L1 or higher, offer-generator switches to templated mode and deck-builder switches to canned-deck mode for that offer.

Reference: `docs/V5-GAP-ANALYSIS-AND-PLAN.md` productization section (§13, items H-I in the plan) and the honest constraint carried from v5: do not productize before 3-4 shipments of the same workflow.

## The shipment gate (hard rule)

Never recommend productization before 3-4 shipments of the same workflow.

- Fewer than 3 shipments: level is `none`, status is `watch`, full stop. No score overrides this. A high retainer LTV on 2 shipments is still a custom offer.
- 3 shipments: L1 is possible only if scope variance is `low` or `medium`. At 3 shipments with `high` variance, hold at `none` or `watch` and name "need 1 more shipment to fix scope" as a blocker.
- 4 or more shipments of the same workflow: L1 is on the table, and higher levels open per the time-in-level rules below.

"Same workflow" is the unit, not the offer name. Four entirely different builds sold under one offer name do not count as four shipments of one workflow. If each engagement is bespoke, the shipment count toward productization is the count of the repeated workflow, not the contract count.

## The score

Productizability rises with repeatable volume and recurring value, and falls with build cost and how much each engagement differs. Use this shape:

```
productizability = (shipments x retainer_LTV) / (build_complexity x scope_variance)
```

- shipments: the count of the same workflow shipped. More repeats means more of the package is already battle-tested.
- retainer_LTV: the recurring value per client over its life (for example `$4.5k/mo x 12mo+`). Higher recurring value makes a productized package worth the freeze cost.
- build_complexity: how much engineering each new instance takes from scratch. Higher complexity lowers the score because templating it is harder and riskier.
- scope_variance: how much each engagement differs from the last. This is the dominant denominator. High variance means there is no stable thing to freeze, so the score collapses even when volume and LTV are strong.

The score is a judgment aid, not a precise number. Map `scope_variance` and `build_complexity` to low/medium/high and reason about the ratio. The signal you are reading: high shipments and high LTV with low variance is the clearest L2 candidate; high LTV with high variance stays L1 at most, often `none`, because the variance denominator dominates.

Read scope variance carefully. It is the field that most often blocks a tempting offer. An offer can have great volume and great LTV and still be the wrong thing to productize because every client wants it shaped differently. In that case productize the reusable modules inside it (the parts that repeat) rather than the whole package, and say so in the rationale.

## Level recommendation

Recommend against the levels in `state/productization.json`. Read them at runtime; do not hard-code the copy. As seeded:

- L1: fixed scope, fixed price, fixed timeline for a previously-custom T2 offer. Cuts build hours 40-60%. Earliest after 3-4 shipments.
- L2: L1 plus a canned onboarding deck, a monthly report template, and a fixed monitoring stack. Cuts ongoing hours 50% or more. After 6 or more months running at L1.
- L3: self-serve trial, billing, multi-tenant infra, in-app support. Revenue decouples from headcount. Only after L2 retention proves above 80% at 12 months.

Rules for moving up:

- Recommend L1 only when the shipment gate is cleared and scope variance is low or medium.
- Recommend L2 only when the offer has already run at L1 for 6 or more months with the L1 mechanics holding. Do not jump from custom straight to L2.
- Recommend L3 only when L2 retention has proven above 80% at 12 months. L3 is a product decision, not a packaging decision; treat anything short of that proof as not ready.
- When the gate is cleared but variance is `high`, recommend L1 capped (fixed-scope version of the offer) and name the variance as the blocker to L2. Do not recommend L2 or L3 for a high-variance offer.

## Workflow

1. Identify the offer and pull its real shipment count of the same workflow, its retainer LTV, and an honest read of build complexity and scope variance. Use delivery records and the existing candidate in `state/productization.json` if present.
2. Apply the shipment gate first. If fewer than 3 shipments, the answer is `none` / `watch`; record the count and the blocker (for example "need 1 more shipment") and stop scoring for a level.
3. If the gate is cleared, compute the productizability read from the ratio and pick the highest level the move-up rules allow.
4. If variance is high, prefer productizing the repeated modules over the whole package, and reflect that in the level (L1 capped or `none`) and rationale.
5. Set `status`: `watch` when not yet ready, `ready` when the gate and level rules are met and only operational blockers remain, `in-progress` once templating has started downstream, `shipped` once the templated offer is live.
6. List concrete `blockers` (for example "Freeze monitoring stack", "Canned onboarding deck", "Variance too high for L2", "Need 1 more shipment to fix scope").
7. Write or update the candidate in `state/productization.json` (see record shape).
8. If the recommended level is L1 or higher, trigger the downstream mode switch for that offer (see Downstream handoff).

## Record shape

Update the `candidates` array in `state/productization.json`. Each candidate matches the `Productization` type:

```json
{
  "id": "prod-insurance-renewal",
  "offer": "Insurance Renewal Engine",
  "candidateTier": "T2",
  "level": "L2",
  "shipments": 4,
  "scopeVariance": "low",
  "retainerLtv": "$4.5k/mo x 12mo+",
  "status": "ready",
  "rationale": "Lowest scope variance once shipped 3+ times; best L2 candidate. 10 clients x $4.5k = $45k MRR with one engineer plus QA.",
  "blockers": ["Freeze monitoring stack", "Canned onboarding deck"],
  "sourceAgent": "productization",
  "confidence": "high",
  "createdAt": "2026-06-15T00:00:00.000Z",
  "updatedAt": "2026-06-15T00:00:00.000Z"
}
```

- `level` is one of `none`, `L1`, `L2`, `L3`.
- `scopeVariance` is one of `low`, `medium`, `high`.
- `status` is one of `watch`, `ready`, `in-progress`, `shipped`.
- `candidateTier` is the buyer tier the productized offer targets (T1-T4). Productization mostly lives at T2; modules at T3.
- Carry `confidence` on every record. `high` when shipment count and variance are well evidenced, lower when the workflow-repeat count or LTV is estimated.
- Keep the existing `id` when updating an offer that is already a candidate; bump `updatedAt` only.

## Downstream handoff

When a candidate reaches L1 or higher, that offer stops being generated bespoke.

- offer-generator: flip to templated mode for this offer. It produces the fixed-scope, fixed-price, fixed-timeline version (the L1 package) instead of a custom proposal. Pass the offer id and the recommended level.
- deck-builder: flip to canned-deck mode for this offer. It uses the frozen deck for the package instead of building a per-lead deck.
- The handoff is a signal, not a state write into other entities. This skill updates only `state/productization.json`. The mode switch is consumed by offer-generator and deck-builder when they next run for that offer, keyed off the candidate's `level` being L1 or higher and `status` not `watch`.
- L2 adds the canned onboarding deck, monthly report template, and fixed monitoring stack to that handoff. L3 adds the self-serve path, but L3 is a product build, not a generator mode, so flag it for human-led product work rather than auto-switching.

## Guardrails

- The shipment gate is not negotiable. No score, LTV, or revenue dream productizes an offer under 3-4 shipments of the same workflow.
- Write only `state/productization.json`. Do not edit offers, leads, deals, or any other state file. The downstream switch is a signal those skills read, not a write this skill makes.
- Do not invent shipment counts, LTV, or variance. Read them from delivery records and the existing candidate. If a number is estimated, lower the `confidence` and say so in the rationale.
- Scope variance is the dominant factor. A high-variance offer is not a good fit for L2 or L3 no matter how strong its volume and LTV look. Productize the repeated modules instead and say which ones.
- Productizing is a one-way freeze that trades flexibility for hours back. Recommend it only when the workflow is stable enough that the freeze will hold. When in doubt, hold at `watch` with the blocker named rather than push a fragile package.
- Keep rationales outcome-led and concrete: name the hours freed and the MRR math (for example "10 clients x $4.5k = $45k MRR with one engineer plus QA"), not "we build a product."
- No em dashes in any copy written to state or in rationales. Use periods, colons, or commas.
