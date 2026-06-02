---
name: search-discovery
description: Step 0 Discovery. Run the extensive, intent-aware keyword sweep that lists competitors and surfaces market/pricing signals across platforms, before Sense and Decide. Use to refresh the competitor roster, find new operator-creators/studios, or expand from a named seed.
---

# Search Discovery (Step 0)

This is the front of the flow. Before sensing demand or deciding offers, list who we compete with and what the market is doing. Data-driven and re-runnable from `state/search-framework.json`.

## Inputs
- `state/search-framework.json` (the keyword matrix, lanes, seeds, schema, rules)
- `state/competitor-discovery.json` (existing roster, for dedup + diff)
- `state/system-state.json` (ICP context)

## Workflow
1. Read `state/search-framework.json`. Use its `lanes[].keywords`, `seeds`, and `platforms`.
2. For each lane, run 4-8 WebSearches varying angle + platform. WebFetch only PUBLIC agency/portfolio sites (never login-walled LinkedIn/Instagram profile pages).
3. Extract each competitor against the `extractionSchema`: name, brand, category, platforms (platform:handle), primaryOffer, pricing, niche, audience, contentAngle, notableClaim, threat, confidence, sources[].
4. Apply `rules`: real + sourced only (never fabricate), gated-profile honesty (snippet -> confidence:low), threat scale, dedup by lowercased name (merge sources/platforms).
5. Diff against the existing `state/competitor-discovery.json` and add new finds; bump `count`, `byCategory`, `byThreat`.
6. Write market + pricing signals into `state/market-benchmarks.json` and `state/market-signals.json`.

## Scale
For an extensive sweep, fan out one agent per lane (orchestrator + ~15 workers), each returning structured records; dedup centrally. For a quick refresh, run only the hot lanes (operator-creators, mvp-rescue, funding).

## Output
- Updated `state/competitor-discovery.json` (the roster shown on /competitors).
- Updated `state/market-benchmarks.json` (the intelligence metrics).
- A short run summary: new vs total, by category, by threat.

## Rules
- Named, sourced competitors only. No invented names, pricing, or audience numbers.
- Mark snippet-only social handles `confidence: low`. Flag self-reported revenue/audience as unverified.
- Hands off to: Competitor Intelligence (deep-dive the top high-threat), then Opportunity Intelligence (decide offers against the real landscape).
