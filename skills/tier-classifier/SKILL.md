---
name: tier-classifier
description: Semantically classify an enriched Outreach OS lead into a buyer segment (T1-T4) plus confidence, budget band, and readiness (Hot/Warm/Cold). Use after enrichment to route a lead to the right budget band and sales motion, and to flag low-confidence leads for human review before any outreach.
---

# Tier Classifier

Use this skill to read an enriched lead and decide two separate things: which buyer segment it belongs to (T1-T4) and how ready it is to buy (Hot/Warm/Cold). These are two axes, not one. Segment is about who they are and what they can pay. Readiness is about whether there is a clock on the problem right now. A perfect-fit T3 with no current trigger is a Cold T3, not a downgrade to T1.

Classify by meaning, not by keyword match. The same phrase means different things in different contexts. "Drowning in bookings" from a single-location salon owner is T1. "Drowning in claims intake" from a 40-person multi-clinic group is T2. Read the whole picture: funding, size, stack, the triggering signal, and who the buyer is. Then weigh them in priority order below.

## The two axes

**Segment (buyerTier): who they are and what they can pay.**

| Tier | Segment | Monthly band | Who | Motion |
| --- | --- | --- | --- | --- |
| T1 | Local owner-operator | $2.5-4k/mo | 1-20 staff, single/few sites, owner decides | Fast, fixed-scope, light-touch |
| T2 | Mid-market SMB | $4-8k/mo | 20-200 staff or funded early startup, ops/growth/product owner exists | Consultative, scoped diagnosis |
| T3 | D2C / scaling SaaS | $8-16k/mo | Funded or real revenue, real traffic, product is the business | Outcome-led, often paid diagnostic |
| T4 | Enterprise / scaled | $21k+/mo | 250+ or Series B+, department owns budget, security/procurement in loop | Multi-stakeholder, pilot-then-land |

The source of truth for the full firmographic, technographic, and buyingReadiness profile of each tier is `state/tiers.json` and `docs/outreach/icp-and-tiers.md`. Read them. The table above is the summary, not the spec.

**Readiness: how urgent the problem is right now.**

- **Hot:** acute, time-boxed pain or active buying language. A launch broke, traffic spiked, a key person just left, they are comparing vendors this week.
- **Warm:** the problem is present and named, but there is no clock. They feel it, they have not started shopping.
- **Cold:** a genuine fit, but no current trigger. Right segment, right pain profile, nothing firing today.

A lead can be any combination. Hot T1, Cold T4, Warm T3 are all valid. Never collapse the two axes into one number.

## Inputs

- The enriched lead (firmographics, technographics, signals, decision-maker, compliance).
- `state/tiers.json` (the tier definitions: firmographic, technographic, buyingReadiness, pain, motion per tier).
- `docs/outreach/icp-and-tiers.md` (the full reference, including the signal-to-tier mapping logic in Section 3).
- `state/leads.json` (where the output is written).

## How to weigh the inputs

Read in this priority order. Higher inputs override lower ones.

1. **Funding or revenue evidence.** The strongest budget-band predictor. A named seed or Series A pushes toward T2-T3. Series B+ pushes toward T4. Stated MRR with no raise can still clear T2-T3 on revenue alone. No funding and no revenue signal caps the lead at T1 until something proves otherwise.
2. **Firmographic size.** Headcount, number of locations, traffic. This separates T1 (single-site, owner-led) from T2 (a team with a named ops or growth owner) from T3 (real traffic, product is the business) from T4 (a department owns the budget).
3. **Technographic surface.** Stack complexity and whether a production system is load-bearing. A single manual process on an off-the-shelf stack is T1. A brittle but load-bearing custom app under traffic is T3.
4. **Triggering signal.** The phrase that surfaced the lead. This mostly sets readiness and confirms the problem matches an outcome we deliver. It can nudge the tier but rarely sets it alone.
5. **Decision-maker reachability.** One person who can say yes, or a committee. A committee with security and procurement implies the T4 motion regardless of band.

When inputs disagree, that disagreement lowers confidence. It does not get averaged into a tier.

## Confidence

Confidence is how many independent inputs agree, and it is deliberately conservative.

- **high:** funding/revenue, size, and stack all point at the same tier, and the triggering signal is consistent.
- **medium:** two inputs agree, one is missing or soft.
- **low:** inputs conflict, or the strongest predictors (funding, size) are unknown.

## The core rule: never mis-tier

The cost of a wrong tier is a wasted onboarding slot, and onboarding slots are the scarcest thing the studio has (8 active clients max, 2 onboardings in flight). Running a T4 motion on a misclassified T1, or a light T1 motion on a real T4, burns that slot.

So: **low confidence means flag, not guess.** When confidence is low, set `buyerTier` to your best estimate, set `confidence: "low"`, and set `needsHumanReview: true`. Do not let the lead auto-draft. Low confidence almost always means a missing input (no funding evidence, ambiguous size). The fix is to enrich and re-run, or have a human set the tier. A confident wrong answer is worse than an honest "needs review."

Also: if an anti-signal is present (free / equity-only / pre-product idea-stage / "cheapest possible patch" / student / side project), down-weight or drop the lead before assigning a tier at all. These fail the budget floor and do not have the problem we solve.

## Output

Write these fields onto the lead in `state/leads.json` (field names are locked by the data model):

- `buyerTier`: `"T1"` | `"T2"` | `"T3"` | `"T4"`.
- `confidence`: `"high"` | `"medium"` | `"low"`.
- `budgetBand`: the monthly band string for the tier, e.g. `"$4-8k/mo"`.
- `budgetTier`: the numeric monthly figure used for economics math (e.g. `6000` for the midpoint of the T2 band).
- `readiness`: `"Hot"` | `"Warm"` | `"Cold"`.
- `needsHumanReview`: `true` when `confidence` is `"low"`, otherwise `false`.

Keep `buyerTier` and `readiness` independent. Do not let a Cold readiness pull the segment down, and do not let a Hot readiness pull the segment up.

```json
{
  "id": "lead-...",
  "company": "Northside Family Health Group",
  "buyerTier": "T2",
  "confidence": "high",
  "budgetBand": "$4-8k/mo",
  "budgetTier": 6000,
  "readiness": "Warm",
  "needsHumanReview": false
}
```

## Worked example

**Lead:** Northside Family Health Group. 40 staff across 4 clinic locations. Ops manager (not the owner) is the named contact. Stack: a vertical EHR plus a Salesforce CRM. No public funding, but clearly a profitable established group. Triggering signal: the ops manager posted asking for help because front-desk staff are spending hours re-keying patient intake forms into the CRM and renewal reminders keep slipping. No "we are buying this week" language.

**Reasoning by input:**

1. Funding/revenue: no raise, but a 40-person multi-clinic group is plainly revenue-bearing with a real operating budget. This clears the T1 cap and supports a T2-T3 band on revenue alone.
2. Firmographic size: 40 staff, 4 locations, a named ops manager who is not the owner. This is squarely a team with an operational owner. That is the T2 definition, not T1 (single-site, owner-led) and not T3 (the product is not the business; this is internal ops, not real user traffic on a product).
3. Technographic surface: a vertical EHR plus a CRM with a document-abstraction and renewal-sequence pain. That is the textbook T2 technographic and pain profile, not a brittle production app under load (T3) and not a single manual process on an off-the-shelf stack (T1).
4. Triggering signal: intake re-keying and slipping renewals. Real, named, recurring pain. But there is no clock, no "we need this fixed by Friday," no active vendor comparison. That sets readiness to **Warm**, not Hot.
5. Decision-maker: one ops manager, likely one influencer above them. Single primary buyer, so the T2 consultative motion fits. Not a T4 committee.

**Classification:**

- `buyerTier`: **T2.** Size, surface, and pain all agree, and revenue clears the band.
- `confidence`: **high.** Three independent inputs point at T2 and nothing conflicts.
- `budgetBand`: `"$4-8k/mo"`.
- `budgetTier`: `6000`.
- `readiness`: **Warm.** Pain is present and named, no current trigger.
- `needsHumanReview`: `false`.

Note how segment and readiness moved independently. The lead is a confident T2 on segment and a Warm on readiness. The lack of urgency did not pull it down to T1, and a strong T2 fit did not invent urgency it does not have.

**Contrast (what would flip it to low confidence):** if headcount were unknown and there were no clear sign whether this is one clinic or four, size and band would both be guesses. That conflict drops confidence to **low**, sets `needsHumanReview: true`, and holds the lead out of auto-drafting until someone enriches it or sets the tier by hand.

## Guardrails

- Classify by meaning, not keyword. The same phrase changes tier with context.
- Segment and readiness are separate axes. Never merge them.
- Low confidence flags for human review. Never guess a tier confidently when the strongest predictors are missing.
- Drop or down-weight anti-signal leads before assigning a tier.
- Tier never overrides compliance. A Hot T4 with `canEmail: false` still does not get emailed; that is the validator's job, not this skill's.
- Use only the locked field names: `buyerTier`, `confidence`, `budgetBand`, `budgetTier`, `readiness`, `needsHumanReview`.
