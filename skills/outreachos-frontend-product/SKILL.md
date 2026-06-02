---
name: outreachos-frontend-product
description: Build and refine the Outreach OS Next.js frontend command center. Use when creating dashboard UI, connecting state files to frontend data, improving UX, adding views for agents, opportunities, reports, leads, deals, capacity, or learning.
---

# Outreach OS Frontend Product

Use this skill for the Next.js app in this repo.

## Product Principle

This is an operating command center, not a landing page. Prioritize dense, scannable, decision-oriented interfaces over marketing sections.

## Current Stack

- Next.js App Router.
- TypeScript.
- Plain CSS in `app/globals.css`.
- `lucide-react` icons.
- Static product data in `lib/revenue-intelligence.ts`.
- Source spec in `docs/parsed/revenue-intelligence-engine-spec-v4.md`.

## Workflow

1. Read the state files needed for the view.
2. Map state to user decisions:
   - What changed?
   - What should we sell?
   - Who should we contact?
   - What needs approval?
   - What is capacity risk?
3. Keep views operational:
   - Weekly report.
   - Opportunities.
   - Agents.
   - Leads.
   - Deals.
   - Capacity.
   - Learning.
4. Use stable dimensions for cards, tables, controls, and dense panels.
5. Use icons for actions and compact labels.
6. Avoid instructional copy inside the app.
7. Run build or type check after changes.

## UI Guardrails

- No nested cards.
- No decorative orbs.
- No single-hue purple, beige, dark blue, or brown palette.
- No oversized marketing hero unless it is still an actual app screen.
- Text must not overflow on mobile.
- Buttons need responsive press feedback.
- High-frequency interactions should be instant or nearly instant.

## State Integration Direction

Replace mock data in `lib/revenue-intelligence.ts` with adapters that read:

- `state/system-state.json`
- `state/market-signals.json`
- `state/competitors.json`
- `state/opportunities.json`
- `state/leads.json`
- `state/deals.json`
- `state/learning-log.json`

When the app needs writable workflows, add server actions or API routes that call local agent runners, but keep human approval gates explicit.
