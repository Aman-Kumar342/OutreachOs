# Outreach OS Canonical Architecture

This document records the decision to make the current root project the only canonical Outreach OS implementation.

## Decision

Use this repo root as the product:

- Next.js frontend in `app/`
- Agent skills in `skills/`
- Durable JSON state in `state/`
- Product/spec documents in `docs/`
- Deterministic scripts in `scripts/`

Do not migrate the app into `Outreach-OS-master/Outreach-OS-master`. Do not import its NestJS, LangGraph, BullMQ, pnpm workspace, or ATLAS branding unless the user explicitly asks for targeted extraction.

## Why

The current product direction is a stateful command center operated by Codex and Claude agents. That makes a heavy backend agent runtime premature.

The system needs:

- Statefulness.
- Human approvals.
- Agent handoffs.
- Opportunity and lead intelligence.
- Report generation.
- Frontend visibility.

It does not yet need:

- NestJS API.
- BullMQ/Redis.
- LangGraph service runtime.
- Full monorepo migration.
- ATLAS A/B/C/D tier identity as the primary product model.

## Current Runtime Model

1. A human asks for a run or the run is scheduled manually.
2. Codex or Claude Code reads `AGENTS.md`, the relevant skill, and state files.
3. The agent updates structured state and appends the run log.
4. The frontend renders the current state and pending approvals.
5. Deterministic scripts validate or generate artifacts.

## Legacy Reference Policy

`Outreach-OS-master/` is a parts shelf, not the house.

Useful ideas may be copied later:

- Database entities.
- Scoring formulas.
- Connector retry patterns.
- Security/RLS concepts.
- CRM/leads/campaign UI concepts.

Nothing from legacy should become a dependency without a deliberate migration note.

## Near-Term Build Path

1. Keep improving the root Next.js command center.
2. Replace mock frontend data with adapters from `state/`.
3. Add approval queues for pricing, outreach, proposal, and low-confidence recommendations.
4. Add local scripts for validation and report generation.
5. Move to SQLite/Postgres only when JSON state becomes limiting.
6. Add a small API only when the UI needs durable writes from multiple users.
