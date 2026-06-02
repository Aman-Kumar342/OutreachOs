---
name: case-study-matcher
description: Semantically match a classified lead against the proof library and return the top 1-3 most relevant case studies with a match rationale. Use when offer-generator or outreach-writer needs the right proof to back a claim for a specific lead.
---

# Case Study Matcher

Pick the proof that fits the lead. Given a classified lead, search `state/proof-library.json` and return the 1-3 ProofCases most likely to move that buyer, each with a short rationale for why it fits.

This skill does not write copy and does not invent proof. It selects from existing cases and explains the fit. The caller (offer-generator or outreach-writer) decides how to use the result.

## Inputs

- The classified lead (or its key fields): `industry`, `buyerTier`, `pain`, `signals`, `matchedOffer`.
- `state/proof-library.json` (the ProofCase library).
- Optional: `usage` context from the caller, one of `external` or `internal`. Defaults to `internal` when not provided.

## Match priority

Rank candidates in this order. Earlier criteria dominate. Use later criteria only to break ties.

1. Vertical. A case in the lead's exact vertical (industry) is the strongest match. Adjacent verticals count as a partial match (for example: Insurance to Healthcare both being regulated document-heavy SMB work, or D2C ecommerce to B2B SaaS both being growth-stage). Same vertical beats a better outcome in a different vertical.
2. Pain. The case pain should map to the lead pain or matched offer. A claims-review case fits a lead drowning in manual review. A retention case fits a lead with weak repeat-purchase. Pain alignment matters more than headline numbers.
3. Outcome shape. The quantified result should match the outcome the buyer cares about: time saved, cost recovered, revenue lifted, reliability gained. A buyer who feels slow wants a speed proof, not a revenue proof.
4. Tier. Prefer a case at the lead's buyerTier. Same-tier proof signals the build size and deal economics are comparable. Tier is the last tiebreaker, not a hard filter: a strong same-vertical case one tier off still beats a weak in-tier case from an unrelated vertical.

## The publicClaims gate

This is a hard rule. ProofCase `status` controls where a case may appear.

- `verified`: usable in external claims (outreach copy, decks, proposals, anything a prospect reads).
- `draft` and `needs-approval`: internal only. Use them to shape internal reasoning, deal sizing, or what to ask a client for permission to publish. Never surface them, their client details, or their numbers in external-facing copy.

Apply the gate by `usage`:

- `usage: external`: return only `status: verified` cases. If none qualify, return an empty `matches` array and say so in `notes`. Do not relax the gate to fill slots.
- `usage: internal`: all statuses are eligible. Flag each non-verified match with `externalSafe: false` so the caller does not leak it later.

In the current seed library, no case is `verified`. So an `external` request returns zero matches today, with a note that the proof library needs a verified case before this claim can ship. That is correct behavior, not a bug.

## Workflow

1. Read the lead's `industry`, `buyerTier`, `pain`, `signals`, and `matchedOffer`.
2. Read all cases from `state/proof-library.json`.
3. Apply the publicClaims gate for the requested `usage` to get the eligible set.
4. Score each eligible case on the four priority criteria in order.
5. Rank and take the top 1-3. Drop weak matches: if a case only matches on tier with no vertical, pain, or outcome overlap, leave it out rather than pad the list.
6. For each returned case, write a one-line rationale naming the criteria that fired (for example: "Same vertical (Insurance) and same pain (manual review backlog); time-saved outcome matches the lead signal.").
7. Return the result shape below.

## Output shape

```json
{
  "leadId": "lead_...",
  "usage": "internal",
  "matches": [
    {
      "proofId": "proof-arcadia-claims",
      "title": "Claims review time cut 60% for a regional underwriter",
      "rank": 1,
      "matchedOn": ["vertical", "pain", "outcome", "tier"],
      "rationale": "Same vertical (Insurance) and same pain (manual review backlog); the time-saved outcome maps to the lead's slow-review signal; same buyerTier (T2).",
      "status": "needs-approval",
      "externalSafe": false
    }
  ],
  "notes": "Best fit is a needs-approval case, internal use only. No verified case exists for this vertical yet, so this proof cannot back an external claim until approved."
}
```

## Guardrails

- Selection only. Do not edit `state/proof-library.json` or any other state file.
- Never present a `draft` or `needs-approval` case as external proof. The gate is not negotiable.
- Do not invent cases, numbers, client names, or outcomes. If the library has nothing relevant, return an empty `matches` array and say why in `notes`.
- Prefer fewer strong matches over three padded ones. One good fit beats three loose ones.
- Keep rationales factual and outcome-led: name the pain and the result, not "we built X."
- Match on the lead's real fields. If a field is missing, score on what is present and note the gap rather than guessing the vertical or tier.
