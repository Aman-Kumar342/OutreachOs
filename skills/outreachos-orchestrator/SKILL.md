---
name: outreachos-orchestrator
description: Coordinate Outreach OS multi-agent work across Codex and Claude agents. Use when planning, sequencing, assigning, resuming, or auditing revenue-intelligence agent runs, especially when multiple skills or state files are involved.
---

# Outreach OS Orchestrator

Use this skill to run the system like an operating room: choose the right agent skill, preserve state, create handoffs, and keep the work tied to revenue outcomes.

## Inputs

- User request or scheduled run intent.
- `docs/parsed/revenue-intelligence-engine-spec-v4.md`
- State files under `state/`
- Relevant skill under `skills/outreachos-*`

## Workflow

1. Read `state/system-state.json` first.
2. Identify the run type: external sensing, opportunity ranking, lead enrichment, outreach, sales, delivery, learning, or frontend change.
3. Load only the skill needed for the run.
4. Check dependencies:
   - External sensing must update market, competitor, hiring, funding, or trend signals.
   - Opportunity ranking must use external signals plus agency capacity, margin, offers, and pipeline.
   - Outreach must use selected opportunity, lead context, proof, compliance, and human approval state.
   - Learning must compare predictions against actual outcomes.
5. Execute the run or assign it to the best agent.
6. Write outputs to the matching state file.
7. Append a run entry to `state/run-log.json`.
8. If another agent must continue, write a handoff using the format below.

## Agent Selection

- Use Codex for code, state schemas, deterministic transforms, frontend, local automation, and repo edits.
- Use Claude-style reasoning agents for market synthesis, messaging critique, offer positioning, objection analysis, and qualitative strategy.
- Use both when a task needs one agent to produce and another to review.

## Handoff Format

```md
## Handoff
Run id:
Objective:
Current state files read:
State files changed:
Key decisions:
Open risks:
Next agent:
Next action:
Validation needed:
```

## State Rules

- Never rely only on chat memory. Persist important outcomes.
- Keep state append-friendly and auditable.
- Prefer structured JSON for machine-consumed facts.
- Prefer Markdown for human strategy, briefs, and review notes.
- Mark unverified market data as `confidence: low` until sourced.
- Do not overwrite previous predictions. Add new observations and let Learning grade them later.

## Done Criteria

- State is updated.
- Next action is obvious.
- The frontend can render or summarize the result.
- Revenue relevance is explicit: MRR, ACV, speed-to-cash, capacity, conversion, or margin.
