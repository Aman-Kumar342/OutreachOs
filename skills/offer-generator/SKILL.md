---
name: offer-generator
description: Turn a classified lead plus a matched proof case into a per-tier offer concept. Use when a qualified lead needs an offer drafted (T1 one-pager, T2 ROI baseline, T3 velocity build, T4 full proposal). Supports bespoke (default) and templated (productized) modes, anchors pricing to the tier band, and writes a draft that needs human approval before pricing leaves the building.
---

# Offer Generator

Use this skill to produce a single, tier-shaped offer concept for one classified lead. The job is to take a lead that the tier-classifier has already scored and a proof case that the case-study-matcher has already matched, and assemble the offer document the sales motion for that tier expects.

This skill drafts. It never sends, never sets a final price, and never publishes a claim. Pricing is a human-approved gate. Every output is written to state as a draft with `needsHumanApproval: true`.

## Position before structure

Every offer leads with the prospect's problem and the outcome they want, in their words. Name the problem, commit to the outcome, then reveal what gets built. Never open with "we build X." The tier sets the band and the motion; it never changes the position.

- Good fit / not a fit is stated plainly per offer, never hidden.
- No em dashes in any copy. No "10x," no "guaranteed ROI," no "seamless," "revolutionary," or "transformation."
- Scarcity is real or absent. The studio runs 8 active clients and 2 onboardings in flight at once. Use that number where it belongs. Never invent a different one.
- Every quantified claim traces to the matched proof case or to the prospect's own stated numbers. No invented metrics.

## Inputs

- One classified `Lead` (from `state/leads.json`): `buyerTier` (T1-T4), `readiness`, `budgetBand`, `budgetTier`, `industry`, `signals`, `matchedOffer`, `compliance`, `productizable`.
- One matched `ProofCase` (from `state/proof-library.json`, supplied by the case-study-matcher): `title`, `vertical`, `tier`, `quantifiedResult`, `architecture`, `tools`, `dealSize`, `proofAssets`, `status`.
- The tier band for pricing: `state/tiers.json` via `getTierDefs()`. Read the `TierDef` whose `tier` matches the lead's `buyerTier` for `monthlyLow`, `monthlyHigh`, `priceBand`, `offer`, `motion`, `engWeeks`, `proofAsset`.
- The offer being matched: `state/offers.json` via `getOffers()`. Read `productizationLevel` and `targetBuyerTiers` to decide mode.
- Productization detail when templated: `state/productization.json` via `getProductization()` and `getProductizationLevels()`.
- Capacity reality: `state/system-state.json` via `getAgency()` for `capacityModel`, current stage, and onboarding slots.

If the lead has no matched proof case, call the case-study-matcher first. Do not fabricate proof.

## Two modes

Pick the mode from the matched offer's `productizationLevel`.

### Bespoke (default)

Use when `productizationLevel` is `none`, or when the lead is the primary ICP (funded startup with a production system in trouble) whose surface is custom. Write the offer from the prospect's specific signals and the matched proof case. Scope is named to their workflow.

### Templated (productized)

Use only when the matched offer has `productizationLevel` of `L1` or higher AND the productization candidate for that offer has low scope variance. In this mode the structure is already fixed by prior shipments; the generator only fills the variable slots:

- Company name and contact.
- Vertical / industry.
- The prospect's stated numbers (current cost, volume, hours) where they gave them.
- Dates and timeline from the fixed package.
- The proof case for that vertical.

Do not re-derive scope, pricing logic, or architecture in templated mode. Pull them from the productization record. If scope variance is `high` for that candidate, fall back to bespoke even if a level is set (see `state/productization.json` rationale: high-variance offers productize modules, not the whole package).

## Per-tier structure

Match the structure to the lead's `buyerTier`. Each tier has a different document because each tier buys differently (see `docs/outreach/icp-and-tiers.md`).

### T1: Local owner-operator ($2.5-4k/mo)

A one-pager. Light, fast, fixed scope. The motion is as light as the band.

- One named workflow stated as their problem and the outcome (for example: missed calls and no follow-up, fixed so no lead goes cold).
- One Loom-demo reference or the matched T1 proof asset.
- Flat price, fixed scope, 30-day stabilization window.
- Good fit / not a fit line.
- One clear next step (20-minute call).

### T2: Mid-market SMB ($4-8k/mo)

The workhorse. Consultative and scoped. Lead with their current cost.

- Current-cost baseline: their stated hours or cost today, in their numbers.
- The multi-step system that removes it, named to their workflow.
- Quantified hours / cost saved and payback, anchored to the matched proof case's `quantifiedResult`.
- Architecture diagram (described in text; reference `architecture` from the proof case).
- Two vertical case studies (the matched case plus one same-vertical sibling from the proof library).
- A scoped pilot as the close.

### T3: D2C / scaling SaaS ($8-16k/mo)

Velocity framing for funded, time-boxed buyers. Outcome-led, often paid-diagnostic first.

- Velocity framing: the cost of staying broken, the speed of getting solid.
- The "AI team" roster: the named roles (for example: retention agent, attribution analyst, support deflection) the build stands up. Keep roles concrete and tied to their channels.
- A working prototype or paid-diagnostic offer as the proof step.
- Attribution / ROI model tied to their funnel.
- D2C / SaaS case studies from the proof library.
- Next step: scope the prototype or paid diagnostic.

### T4: Enterprise ($21k+/mo)

A full proposal. Multi-stakeholder, pilot-then-land. Longest cycle, highest friction.

- Problem and scope, framed against a named outcome the champion can defend internally.
- Multi-agent architecture, described for both the technical buyer and the committee.
- Security and compliance posture (SOC2 direction, data handling). Do not assert certifications the studio does not hold; describe posture and intent, flag any claim for approval.
- Phased rollout starting with a scoped paid pilot. Never sell the whole platform on day one.
- ROI model and named references (references require the public-claim approval gate).
- SOW outline.

## Pricing rules (human-approved gate)

- Anchor the monthly to the tier band from `state/tiers.json` (`monthlyLow` to `monthlyHigh` for the lead's `buyerTier`).
- Never quote below the band floor (`monthlyLow`). Never quote below the blended studio floor of ~$3,750/mo blended ACV. A correctly classified T1 still gets checked against the blended floor before it consumes an onboarding slot.
- Apply the `throttle.priceFloorMultiplier` from `getAgency()` if set above 1.
- Setup / build fee follows the tier's `engWeeks` and the matched proof case's `dealSize` as a reference point, not a copy.
- Output pricing as `priceGuidance` (a range or anchor with rationale), not a committed number. The human approves the final price before it appears in any outreach.
- Higher tiers carry up as the proof library grows (T3 pushes to $12k+ at S2, $15k+ at S3). Read current stage from `getAgency().currentStage`.

## Workflow

1. Read the lead. Confirm `buyerTier`, `readiness`, and `compliance` are present. If `readiness` is low-confidence or the lead is flagged for review, stop and hand back for manual tier confirmation.
2. Read the matched proof case. If none is supplied, call the case-study-matcher to get one for this tier and vertical. If no verified or draft case exists for the tier, draft with `confidence: low` and flag the missing proof.
3. Read the matched offer's `productizationLevel` and the productization candidate's `scopeVariance`. Choose bespoke or templated.
4. Assemble the per-tier structure for the lead's `buyerTier`.
5. Compute `priceGuidance` against the tier band and the floors. Never below floor.
6. Write the offer concept to state as a draft (see Output).
7. Add a handoff note: which lead, which tier, mode, what needs human approval (price, any public claim or reference, any security posture statement).

## Output shape

Write to the lead's deal context (create or update a `Deal`-adjacent draft, or attach the offer concept to the lead record's offer field). The concept itself:

```json
{
  "id": "offer-concept-<leadId>",
  "leadId": "lead-...",
  "buyerTier": "T2",
  "mode": "bespoke | templated",
  "matchedOffer": "Claims Automation Build",
  "matchedProofCaseId": "proof-arcadia-claims",
  "structure": "t1-onepager | t2-roi | t3-velocity | t4-proposal",
  "headline": "Problem-and-outcome opener in their words",
  "goodFit": "Good fit if ... ",
  "notAFit": "Not a fit if ... ",
  "sections": {
    "baseline": "Their stated current cost / hours",
    "system": "The named multi-step workflow",
    "quantifiedOutcome": "Tied to the proof case result and their numbers",
    "architecture": "From the proof case architecture",
    "caseStudies": ["proof-arcadia-claims", "proof-hoa-maintenance"],
    "nextStep": "Scoped pilot"
  },
  "priceGuidance": {
    "tierBand": "$4-8k/mo",
    "monthlyAnchor": 5000,
    "setupReference": 10000,
    "floorRespected": true,
    "rationale": "Anchored to T2 band, above blended floor, build effort ~3 eng-weeks"
  },
  "sourceAgent": "offer-generator",
  "confidence": "medium",
  "needsHumanApproval": true,
  "createdAt": "2026-06-15T00:00:00.000Z",
  "updatedAt": "2026-06-15T00:00:00.000Z"
}
```

## State write rules

- Set `sourceAgent: "offer-generator"`, a `confidence`, and ISO `createdAt` / `updatedAt`.
- Always set `needsHumanApproval: true`. The price, any public claim, any named reference, and any security posture statement do not leave the system without a human.
- Preserve existing arrays. Use `status` fields rather than deleting.
- Match the field names in `lib/db/types.ts` exactly when writing to `Offer`, `Lead`, or `Deal` shapes.

## Approval gates

Human approval is required before:

- Any price reaches the prospect.
- Any case study, client name, or reference is shared (public-claim gate).
- Any guarantee is offered.
- Any security or compliance certification is asserted.
- Sending the offer.

## Assets

See `assets/per-tier-checklist.md` for the field-by-field checklist each tier's offer must satisfy before it is written as a draft.
