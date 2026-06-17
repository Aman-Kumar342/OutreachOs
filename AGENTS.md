# Outreach OS Agent Instructions

This repo is a stateful multi-agent workspace for building the Outreach OS Revenue Intelligence Engine.

The canonical implementation is the root project. `Outreach-OS-master/` is legacy ATLAS reference material only. Do not import from it, run it, or migrate into it unless the user explicitly asks for targeted extraction.

## First Read

Before any meaningful work, read:

1. `state/system-state.json`
2. `docs/ours-only-architecture.md`
3. The relevant skill (`skills/search-discovery/SKILL.md` for Step 0; `skills/outreachos-*/SKILL.md` otherwise)
4. The task-specific state file under `state/` (incl. `state/search-framework.json` for discovery)
5. `docs/parsed/revenue-intelligence-engine-spec-v5.md` (canonical) only when the product spec is needed

## Core Rule

Do not rely on chat memory for business state. Persist decisions, outputs, handoffs, and run summaries in `state/`.

## The Flow (order matters)

**Step 0 Discovery → 1 Business info → 2 Sense → 3 Decide offer → 4 Source leads → 5 Outreach → 6 Sales → 7 Delivery → 8 Learn ↻**

**Step 0 Discovery is the front of the flow.** Before sensing or deciding, run the keyword sweep that lists competitors and surfaces market/pricing signals across platforms. The framework lives in `state/search-framework.json` (lanes, keyword matrix, seeds, schema) and is run by `skills/search-discovery/SKILL.md`. Per-offer lead buying-signal phrases (used in Step 4) live in `state/signal-dictionaries.json`.

## Skill Routing

- Use `skills/search-discovery/SKILL.md` FIRST for Step 0 discovery: list competitors + market signals from the keyword framework in `state/search-framework.json`.
- Use `skills/outreachos-orchestrator/SKILL.md` for multi-step or multi-agent work.
- Use `skills/outreachos-state/SKILL.md` before changing any state file.
- Use `skills/outreachos-external-intelligence/SKILL.md` for market, competitor, trend, hiring, and funding sensing.
- Use `skills/outreachos-opportunity-intelligence/SKILL.md` for offer x segment ranking.
- Use `skills/outreachos-lead-intelligence/SKILL.md` for sourcing, enrichment, scoring, and budget tiering.
- Use `skills/outreachos-outreach-sales/SKILL.md` for outreach, replies, call coaching, proposals, and deal scoring.
- Use `skills/outreachos-delivery-learning/SKILL.md` for delivery planning, case studies, outcomes, and learning loops.
- Use `skills/outreachos-frontend-product/SKILL.md` for the Next.js frontend.
- Use `skills/outreachos-war-room-report/SKILL.md` for the 40+ page AI GTM War Room PDF, report prompt, diagrams, cheat sheets, and regeneration workflow.

## Agent Responsibilities

- Codex: repo edits, frontend, deterministic transforms, state schemas, automation scripts, validation, local builds.
- Claude-style agents: synthesis, market interpretation, positioning, message critique, objection analysis, strategic review.
- Human: approve pricing, guarantees, public claims, final outreach sends, proposal sends, and any low-confidence high-impact decision.

## State Updates

After every agent run:

1. Update the relevant state file.
2. Append to `state/run-log.json`.
3. Add a handoff to `state/handoffs.md` if work is unfinished or another agent should continue.
4. Mark confidence and human approval needs.

## Product Direction

Build an operational command center, not a landing page. Every view should help decide:

- What changed in the market?
- What should we sell next?
- Who should we contact?
- What needs approval?
- What capacity or margin risk exists?
- What did the system learn?

## Legacy Policy

- `Outreach-OS-master/` is excluded from normal tooling.
- Use `docs/legacy-atlas-reference.md` if legacy context is requested.
- Copy useful ideas into root-owned files; never add runtime imports from legacy.
- The agent backend is Codex/Claude skills + state until a conventional API/database is genuinely needed.
