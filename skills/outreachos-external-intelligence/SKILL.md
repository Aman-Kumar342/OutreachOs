---
name: outreachos-external-intelligence
description: Run Outreach OS external intelligence for market, competitor, trend, hiring, and funding sensing. Use when scanning or synthesizing public demand signals, competitor movement, price pressure, funding events, hiring demand, or weekly market reports.
---

# Outreach OS External Intelligence

Use this skill to sense what the market wants before outreach volume is increased.

## Sources

- LinkedIn: founder posts, hiring trends, automation complaints, operational wins.
- Reddit: SMB, agency, insurance, healthcare, and operations pain.
- Product Hunt and startup launches: categories being productized.
- G2 and review surfaces: fast-growing tools and recurring complaints.
- Crunchbase and funding news: new buying capacity.
- Job boards: manual-work roles such as support, claims, scheduling, reviewers, and operations.
- Competitor websites and outbound examples: offers, pricing, guarantees, proof, hooks, and verticals.

## Workflow

1. Read `state/system-state.json`, `state/market-signals.json`, and `state/competitors.json`.
2. Define the sensing window, usually last 7 days for weekly report or last 24 hours for daily jobs.
3. Collect observations with source URLs or source descriptions.
4. Normalize each observation into a market signal or competitor record.
5. Synthesize trend shifts:
   - Rising demand.
   - Cooling demand.
   - Pricing compression.
   - Competitor crowding.
   - New buying capacity.
   - Hiring-driven automation demand.
6. Write updated records.
7. Flag anything that should trigger Opportunity Intelligence.

## Output Requirements

For each market signal:

```json
{
  "id": "signal_...",
  "source": "LinkedIn | Reddit | ProductHunt | G2 | Crunchbase | JobBoard | Other",
  "topic": "Claims automation",
  "segment": "Insurance",
  "direction": "up | down | flat | emerging",
  "magnitude": 0,
  "observedAt": "2026-06-12T00:00:00.000Z",
  "evidence": ["short evidence summary"],
  "confidence": "low | medium | high",
  "sourceAgent": "external-intelligence",
  "createdAt": "2026-06-12T00:00:00.000Z",
  "updatedAt": "2026-06-12T00:00:00.000Z"
}
```

For each competitor:

```json
{
  "id": "competitor_...",
  "name": "Competitor name",
  "category": "Agency | Startup | Adjacent",
  "offers": ["AI Voice Agent"],
  "pricing": [{"offer": "AI Voice Agent", "amount": 2200, "cadence": "monthly"}],
  "guarantees": [],
  "positioning": "short summary",
  "hooks": [],
  "proof": [],
  "confidence": "low | medium | high"
}
```

## Weekly Report

Produce four sections:

- Market summary.
- Competitor summary.
- Opportunity summary.
- Threat summary.

Keep the report decision-oriented. End with no more than three recommended pushes and three threats.
