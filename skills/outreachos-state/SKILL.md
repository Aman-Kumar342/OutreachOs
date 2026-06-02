---
name: outreachos-state
description: Manage durable state, memory, schemas, run logs, and handoffs for Outreach OS multi-agent workflows. Use when creating, reading, updating, validating, or repairing state files for Codex or Claude agent collaboration.
---

# Outreach OS State

Use this skill whenever statefulness matters. The goal is for any future agent to resume work without guessing what happened before.

## Canonical Files

- `state/system-state.json`: current operating snapshot.
- `state/run-log.json`: append-only run history.
- `state/market-signals.json`: external demand observations.
- `state/competitors.json`: competitor offers, pricing, proof, and hooks.
- `state/opportunities.json`: ranked offer x segment pushes.
- `state/leads.json`: lead and account intelligence.
- `state/deals.json`: pipeline, proposals, outcomes, and objections.
- `state/learning-log.json`: predictions versus actual outcomes.
- `state/handoffs.md`: human-readable continuation notes.

## Read Order

1. `state/system-state.json`
2. The state file for the current task.
3. `state/run-log.json` if the task is a continuation.
4. `docs/parsed/revenue-intelligence-engine-spec-v4.md` only when the spec is needed.

## Write Rules

- Preserve existing arrays unless explicitly cleaning bad data.
- Add `updatedAt` using ISO 8601.
- Add `sourceAgent` for every new record.
- Add `confidence` with one of `low`, `medium`, `high`.
- Use `needsHumanApproval: true` for pricing, claims, guarantees, compliance-sensitive outreach, and final send actions.
- Use `status` fields instead of deleting stale records.

## Record Shape Rules

- Every record needs `id`, `createdAt`, `updatedAt`, `sourceAgent`, and `confidence`.
- Market signals need `source`, `topic`, `direction`, `magnitude`, `observedAt`, and `evidence`.
- Opportunities need `offer`, `segment`, `demandScore`, `competitionScore`, `marginScore`, `capacityScore`, `rank`, and `recommendedAction`.
- Leads need `company`, `segment`, `signals`, `budgetTier`, `matchedOffer`, `score`, and `compliance`.
- Deals need `stage`, `value`, `probability`, `nextStep`, `objections`, and `capacityImpact`.
- Learning entries need `predictionId`, `actualOutcome`, `delta`, `lesson`, and `sourceWeightChange`.

## Validation Checklist

- JSON parses.
- IDs are stable.
- Dates are ISO strings.
- No private credentials or API keys are stored.
- Human approval gates are present for high-stakes actions.
- Any frontend-visible field has safe fallback text.

## Handoff Discipline

After changing state, add a short entry to `state/handoffs.md` when:

- Work is unfinished.
- A different agent should continue.
- A human approval is required.
- A source is uncertain.

Use the orchestrator handoff format.
