# Search Framework (Step 0 Discovery)

The front of the flow. Before we sense demand or decide offers, we run an extensive, intent-aware keyword sweep that **lists competitors** and surfaces **market + pricing signals** across platforms. It is data-driven and re-runnable.

- **Data (edit your keywords here):** `state/search-framework.json`, lanes, keyword matrix, seeds, platforms, extraction schema, rules.
- **Runner:** `skills/search-discovery/SKILL.md` (+ `.claude/agents/search-discovery.md`).
- **Writes to:** `state/competitor-discovery.json` (the roster on `/competitors`), `state/market-benchmarks.json` (the intel metrics), `state/market-signals.json`.

## Where it sits in the flow
```
0 DISCOVERY → 1 Business info → 2 Sense → 3 Decide offer → 4 Source leads → 5 Outreach → 6 Sales → 7 Delivery → 8 Learn ↻
(keyword sweep:                 (demand)   (what to sell)   (who fits it)
 competitors + market)
```
Two distinct keyword systems:
- **Step 0 (this):** discovers the **competitive + market landscape** (who we compete with, pricing, white space). Keywords in `state/search-framework.json`.
- **Step 4 (Source):** discovers **individual leads** via per-offer buying-signal phrases in `state/signal-dictionaries.json`.

## The lanes (15)
Seed expansion (from your named competitors) · operator-creators on Instagram / LinkedIn / YouTube / X · MVP-to-production rescue · dev studios for funded startups · fractional CTO firms · productized AI agencies · D2C marketing-team agencies · vertical workflow shops (insurance/healthcare/legal) · India agencies & creators · agency directories · info-product creators · market + pricing signals.

Each lane runs 4-8 web searches (varying angle + platform) and fetches public agency sites. Records are extracted to the schema and deduped by name.

## Your seeds (expand from these)
- Aryan Mahajan (NexForge AI / INSTIG8 AI)
- Aryaman Upmanyu / Aryan Upmanyu (LanceMart AI)

Add more seeds to `state/search-framework.json.seeds` and the seed-expansion lane will hunt look-alikes.

## Rules
- Real, sourced competitors only. Never fabricate names, pricing, or audience numbers.
- LinkedIn/Instagram profiles are login-walled: use public snippets + the operator's public site; mark such records `confidence: low`.
- Threat: high = same wedge/ICP, moderate = adjacent, low = info-product/tangential.
- Cadence: weekly full sweep; daily targeted re-runs on hot lanes.

## How to run it
- Full extensive sweep: orchestrate one agent per lane (the 15-lane fan-out used to build the current 172-competitor roster).
- Quick refresh: run only the hot lanes (operator-creators, mvp-rescue, funding).
- Edit `state/search-framework.json` to change keywords, add seeds, or add a lane; the runner picks up the changes.
