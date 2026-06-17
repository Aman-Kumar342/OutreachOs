# Outreach OS Agent Backend Plan

The backend for this project is agent-operated first. Codex and Claude-style agents share durable state in `state/`, use project-local skills in `skills/`, run deterministic scripts in `scripts/`, and expose results to the Next.js frontend.

The legacy `Outreach-OS-master/` folder is reference material only. It is not the backend for this product.

## Runtime Model

1. External Intelligence agents sense market and competitor movement.
2. Opportunity Intelligence scores offer x segment pairs.
3. Lead Intelligence turns selected opportunities into qualified accounts.
4. Outreach and Sales agents draft messages, call plans, proposals, and deal scores.
5. Delivery and Learning agents update capacity, create proof, and grade predictions.
6. The frontend reads the resulting state and shows approvals, risks, rankings, and next actions.

## State Contract

State is the source of truth:

- `state/system-state.json`
- `state/run-log.json`
- `state/market-signals.json`
- `state/competitors.json`
- `state/opportunities.json`
- `state/leads.json`
- `state/deals.json`
- `state/learning-log.json`
- `state/handoffs.md`

Agents must write structured outputs and append run history. High-stakes actions must set `needsHumanApproval: true`.

## Skill Files

- `skills/outreachos-orchestrator/SKILL.md`
- `skills/outreachos-state/SKILL.md`
- `skills/outreachos-external-intelligence/SKILL.md`
- `skills/outreachos-opportunity-intelligence/SKILL.md`
- `skills/outreachos-lead-intelligence/SKILL.md`
- `skills/outreachos-outreach-sales/SKILL.md`
- `skills/outreachos-delivery-learning/SKILL.md`
- `skills/outreachos-frontend-product/SKILL.md`

Claude agent wrappers live in `.claude/agents/` and point back to these same skills.

## Next Implementation Steps

1. Add state adapters in the Next.js app.
2. Replace dashboard mock data with `state/` data.
3. Add an approvals view for pricing, guarantees, outreach sends, proposal sends, and low-confidence recommendations.
4. Add agent run controls that create queued run records.
5. Add validation scripts for JSON state.
6. Add live external sensing only when source access and compliance rules are confirmed.

## What We Are Not Using Yet

- NestJS backend.
- LangGraph service runtime.
- BullMQ/Redis queues.
- Full pnpm/Turborepo monorepo.
- Legacy ATLAS branding or tier model as the primary product model.

These may be revisited later, but they are intentionally out of the canonical path today.
