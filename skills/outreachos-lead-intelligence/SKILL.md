---
name: outreachos-lead-intelligence
description: Run Outreach OS lead intelligence, buying-signal detection, enrichment, segmentation, offer matching, budget-tier detection, and compliance tagging. Use when sourcing, scoring, enriching, or qualifying leads for the selected opportunity.
---

# Outreach OS Lead Intelligence

Use this skill to turn selected opportunities into qualified accounts and contacts.

## Inputs

- `state/opportunities.json`
- `state/leads.json`
- Market, hiring, and funding signals from external intelligence.
- Agency proof, offers, and price floors.

## Lead Sources

- Google Maps and local directories.
- LinkedIn companies and decision makers.
- Apollo or lead databases.
- Crunchbase and funding sources.
- Job boards and ATS pages.
- Clutch, G2, review sites, search results, and company websites.

## Workflow

1. Select one active opportunity with action `push` or `test`.
2. Build an ICP query:
   - Segment.
   - Company size.
   - Geography.
   - Hiring roles.
   - Tech stack or operational pain.
   - Exclusions.
3. Enrich each account:
   - Firmographics.
   - Workflow gaps.
   - Buying signals.
   - Decision makers.
   - Budget tier.
   - Competitors or current tools.
   - Compliance region.
4. Score expected value:
   - Pain intensity.
   - Timing.
   - Budget fit.
   - Matched offer fit.
   - Proof fit.
   - Capacity fit.
5. Tier leads:
   - Hot: immediate trigger plus budget and strong fit.
   - Warm: fit is good but timing is weaker.
   - Cold: usable but no current intent.
6. Write to `state/leads.json`.

## Output Shape

```json
{
  "id": "lead_...",
  "company": "Example Co",
  "segment": "Insurance",
  "website": "https://example.com",
  "contacts": [],
  "signals": [
    {
      "type": "hiring | funding | review | expansion | tech_change | complaint",
      "summary": "Hiring claims reviewers",
      "recencyDays": 14,
      "confidence": "medium"
    }
  ],
  "budgetTier": "2k | 5k | 10k | unknown",
  "matchedOffer": "Claims Automation",
  "score": 84,
  "tier": "Hot",
  "compliance": {
    "region": "US",
    "canEmail": true,
    "requiresOptOut": true
  },
  "needsHumanApproval": false
}
```

## Guardrails

- Do not invent decision-maker names.
- Mark uncertain contacts as `confidence: low`.
- Do not create outreach copy for leads without compliance fields.
- Do not lower budget qualification when delivery capacity is tight.
