---
name: deck-builder
description: Generate the per-tier proof and proposal deck for a classified lead. Routes T1 (Loom plus 1-page), T2 (Gamma lightweight), T3 (Gamma Generate API narrative), T4 (Beautiful.ai .pptx-native, optional 2Slides) by buyer tier. Use after a lead is classified, an offer is generated, and proof cases are matched, when the next sales step needs a deck or one-pager.
---

# Deck Builder

Use this skill to turn a classified lead, its generated offer, and its matched proof cases into the right artifact for the next sales conversation. The artifact is matched to the buyer tier, not to a single house template. A T1 owner wants a 90-second Loom and a one-pager. A T4 procurement committee wants a .pptx they can forward, redline, and attach to a security review. Same proof, different vehicle.

The output is always a draft. A human approves before anything is sent or shared, same as every other send in the system.

## Inputs

You need all three before building. If any is missing, stop and say what is missing.

- **Classified lead** from `state/leads.json`: `buyerTier` (T1-T4), `readiness` (Hot/Warm/Cold), `budgetBand`, `industry`, `company`, `contact`, `matchedOffer`, and the triggering `signals`.
- **Generated offer** from `state/offers.json`: the offer matched to this lead, including `targetBuyerTiers` and `productizationLevel` (none / L1 / L2 / L3).
- **Matched proof cases** from `state/proof-library.json` (the output of `case-study-matcher`): one to three `ProofCase` records whose `tier`, `vertical`, and `pain` align with this lead. Each carries `quantifiedResult`, `architecture`, `tools`, `dealSize`, and `proofAssets`.

Read `docs/outreach/icp-and-tiers.md` for what each tier expects and `skills/outreachos-state/SKILL.md` for how to write back to state.

## Productized vs bespoke (decide this first)

Check `offer.productizationLevel` before choosing a tool.

- **Productized (L1 / L2 / L3):** the offer scope is frozen. Do **not** generate a new deck per lead. Use the **single canned deck for that offer** and fill merge fields only. This protects margin: a productized offer that re-generates a fresh deck every time is not productized. Merge fields are the only per-lead variation. See "Merge fields" below.
- **Bespoke (none):** generate per-lead through the tier route below. The deck is assembled from this lead's matched proof and this offer's outcome framing.

The canned productized deck lives as a template asset for the offer (one per productized offer). The skill fills it; it does not author a new one per lead.

## Tier routing

| Tier | Artifact | Tool | Why this tool |
| --- | --- | --- | --- |
| **T1** | None. Loom plus a 1-page summary. | Loom (screen recording) + a one-page doc. | Owner-led, fast, fixed scope. A full deck is overkill and slows a same-week yes. The Loom carries the diagnosis; the one-pager carries scope and price. |
| **T2** | Lightweight deck (6-10 slides). | Gamma (interactive editor). | Consultative but bounded. Gamma is fast to assemble and good enough for a single decision-maker plus one influencer. Share as a link. |
| **T3** | Narrative deck (problem to outcome arc). | Gamma Generate API. | Outcome-led, paid-diagnostic motion. The Generate API drafts the narrative arc programmatically from the offer plus proof, then a human edits in Gamma. Technical buyer who will respect a sharp problem-first story. |
| **T4** | .pptx-native deck. | Beautiful.ai (primary). 2Slides as an agent-drivable option. | Procurement forwards, redlines, and attaches .pptx files. A link-only deck dies in a security review. Beautiful.ai exports clean .pptx and has enterprise templates. 2Slides offers a REST API plus an MCP server, so the agent can drive generation end to end when that path is preferred. |

Routing rules:
1. Read `lead.buyerTier`. Pick the row above.
2. If the offer is productized, ignore the bespoke generation step and fill the canned deck for that offer instead (still using the tier's tool for the artifact format).
3. **Readiness modifies, it does not override.** A Hot T2 still gets a Gamma deck, but lead with the proof case that matches the live trigger and keep it tight. A Cold T4 still gets a .pptx, but lead with the category outcome, not a single incident.
4. T4 default is Beautiful.ai. Use 2Slides only when the agent needs to generate without a human in the editor, or when a 2Slides MCP path is already wired.

## Build steps

1. **Confirm inputs.** Lead is classified, offer is matched, one to three proof cases are matched. Stop if not.
2. **Decide productized vs bespoke** from `offer.productizationLevel`.
3. **Pick the tool** from the tier row.
4. **Assemble content** in this order, in the prospect's language:
   - Their problem and the outcome they want, named first. No mention of what we build yet.
   - The closest matched proof case: the pain it shared, the `quantifiedResult`, and (for T3/T4 technical buyers) the `architecture` and `tools`.
   - The offer scope and the outcome it commits to.
   - Good fit / not a fit, stated plainly for the tier.
   - Price guidance per the offer, with the floor respected. Price is a human-approval gate.
   - One clear next step (book the diagnostic, scope call, pilot).
5. **Generate** via the tool's API or template fill.
6. **Write the draft back to state** (see Output) with `needsHumanApproval: true`.
7. **Hand off** the approved artifact to `outreachos-outreach-sales` for the actual send.

## Merge fields (productized offers)

The canned deck for a productized offer carries only these per-lead slots. Everything else is frozen.

- `{{company}}`, `{{contact}}`, `{{industry}}` from the lead.
- `{{trigger}}`: the one researched fact from `lead.signals` (their post, their raise, their failing endpoint). A productized deck still has to cite a real fact or it does not send.
- `{{proof_result}}`: the `quantifiedResult` of the single best-matched proof case for this vertical.
- `{{price}}` / `{{scope_note}}`: pulled from the offer; price stays a human-approval gate.

If a merge field has no value (for example no trigger fact), flag the lead for review rather than shipping a deck with an empty slot.

## Output shape

Write the deck record to the lead (or the linked deal) in state. Draft only.

```json
{
  "leadId": "lead_...",
  "offerId": "offer_...",
  "tier": "T3",
  "mode": "bespoke | productized",
  "tool": "loom | gamma | gamma-generate | beautiful-ai | 2slides",
  "format": "loom+onepager | link | pptx",
  "proofCaseIds": ["proof_..."],
  "assetUrl": "",
  "mergeFields": {},
  "status": "draft",
  "needsHumanApproval": true
}
```

## Tool credentials and tokens

Each route needs its own access. Record which is wired in `state/source-platforms.json` style notes; do not hardcode secrets in the skill or in state.

- **Loom (T1):** account access for recording and a shareable link. No generation API needed; the Loom is human-recorded over the one-pager.
- **Gamma (T2):** Gamma workspace account. Link sharing.
- **Gamma Generate API (T3):** API key. The Generate API drafts from a prompt built out of the offer plus the matched proof; the draft is then edited in the Gamma workspace before share.
- **Beautiful.ai (T4):** workspace account with enterprise template; export to .pptx so procurement can forward and redline.
- **2Slides (T4, optional):** REST API key, and the 2Slides MCP server if the agent is to drive generation directly. Use when no human is in the editing loop or when the MCP path is already configured.

## Notes

- **Tome is sunset.** Do not route any tier to Tome. It is no longer a supported target.
- The deck never invents proof. Every claim traces to a matched `ProofCase` or to the offer scope.
- No em dashes in any deck copy. No "10x," no "guaranteed ROI," no "seamless / revolutionary / transformation."
- Genuine scarcity only: the real 8-client / 2-onboarding cap is the only scarcity to reference, and only where it fits.
- Price, guarantees, and any send are human-approval gates. The skill drafts; the human approves.
