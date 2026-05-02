# Outreach OS

Outreach OS is a stateful revenue-intelligence command center for an AI agency.

This project is intentionally **agent-operated first**:

- Codex agents handle code, local automation, state schemas, validation, and frontend implementation.
- Claude-style agents handle synthesis, market interpretation, positioning, messaging critique, and strategy.
- The app stores durable state, approvals, run history, opportunities, leads, deals, reports, and learning outputs.

The canonical app is the root Next.js project in this folder. The old `Outreach-OS-master/` folder is legacy reference material only and is excluded from this project’s tooling.

## Core Folders

| Path | Purpose |
| --- | --- |
| `app/` | Next.js command-center frontend |
| `lib/` | Frontend data and product model |
| `skills/` | Codex/Claude agent operating skills |
| `state/` | Durable agent memory and business state |
| `docs/` | Source specs, prompts, and architecture notes |
| `scripts/` | Local deterministic automation |
| `output/` | Generated reports and previews |

## Commands

```bash
npm run dev
npm run build
npm run validate:state
npm run verify
npm run report:war-room
```

## Product Direction

Build an operational command center, not a landing page. Every screen should answer:

- What changed in the market?
- What should we sell next?
- Who should we contact?
- What needs approval?
- What capacity or margin risk exists?
- What did the system learn?

## Agent Backend

The “backend intelligence” is not a traditional agent runtime for now. It is:

1. Project-local skills in `skills/`
2. Durable state in `state/`
3. Human approval gates
4. Local scripts for deterministic transforms and validation
5. Future database/API layer only when volume demands it

This keeps the system fast to evolve while Codex and Claude Code do the high-context reasoning work.
