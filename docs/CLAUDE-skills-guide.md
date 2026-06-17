# Outreach OS — Project Guide for Claude

> Paste this into `CLAUDE.md` (project root). It is the durable map of the skill
> system + architecture so any future session resumes without re-deriving it.

## What this is
Outreach OS is a **stateful, agent-operated revenue-intelligence command center** for a 2-person AI agency going $5k → $30k MRR (6 months), hard-capped at **8 clients / 2 onboardings per month**. The only economic path that fits the cap is **Path B: raise ACV to ~$3,750/client**. Every feature must (a) find higher-ACV / less-saturated niches, (b) convert the selected opportunity faster, or (c) protect margin/capacity. Product spec: `docs/parsed/revenue-intelligence-engine-spec-v4.md`. Master build plan: `docs/MASTER-BUILD-PLAN.md`.

## Architecture (read this first)
```
Claude/Codex agents  ──write──▶  state/*.json  ──read──▶  lib/db (async repo)  ──▶  Next.js app/(app)/*
```
- **State is the source of truth.** No business fact lives in chat or a TS literal — it lives in `state/*.json` with the envelope `{ id, sourceAgent, confidence, needsHumanApproval, createdAt, updatedAt }`.
- **Frontend never imports `state/*.json` directly.** Pages call async getters in `lib/db/index.ts`, which read state and map to UI types (`lib/db/types.ts`). Swapping to **Supabase = reimplement the getters**, no page changes.
- **Backend = skills + state + human gates**, not a server runtime (defer NestJS/queues until volume needs them).
- **Design:** light minimal (Linear × Stripe), defined in `app/globals.css`; shared UI in `components/ui/`, shell in `components/shell/`.
- Verify with `npm run verify` (= `validate:state` + `build`). On Windows, a stale `.next/trace` can lock the build — use a clean distDir or delete `.next`.

## Golden rules (binding)
- **Human-in-the-loop gates** (all `human_required`, in `system-state.json.approvalPolicy`): pricing, guarantees, outreach send, proposal send, public claims. Anything high-stakes sets `needsHumanApproval: true` and lands in `state/approvals.json`.
- **Estimates carry `confidence`** (`low|medium|high`) and are never presented as fact. Unverified external data starts `low`.
- **Capacity-aware:** as onboarding slots fill, min lead score / budget tier / price floor rise (`system-state.json.throttle`). Don't recommend more outreach than delivery can absorb.
- **Never overwrite predictions** — add observations; the Learning skill grades them later.
- After any run: update the relevant state file, append to `state/run-log.json`, add a handoff to `state/handoffs.md` if unfinished.

## The product suite (in `components/shell/nav.tsx`)
The shell is now multi-product (a `ProductSwitcher`). **Only Outreach OS has agent skills today**; the other four are frontend surfaces awaiting their own skills + state.

| Product | Prefix | Skills exist? |
| --- | --- | --- |
| **Outreach OS** (revenue intelligence) | `/` | ✅ 9 skills below |
| Content Studio | `/content` | ⬜ frontend only (`lib/studio-*`) |
| YouTube Automation | `/youtube` | ⬜ frontend only |
| Video Automation | `/video` | ⬜ frontend only |
| GTM Command | `/gtm` | ⬜ frontend only |

## Skill Index — `skills/outreachos-*/SKILL.md`
Each skill has a `.claude/agents/<name>.md` wrapper. Tiers map to the spec: **Sense → Decide → Execute → Learn**.

| Skill | Use when | Reads | Writes | Gates |
| --- | --- | --- | --- | --- |
| **orchestrator** | Planning/sequencing/auditing multi-step or multi-skill runs | system-state, spec, relevant skill | run-log, handoffs | requires human gates downstream |
| **state** | Creating/reading/validating/repairing any state file | system-state + task file | the target state file, handoffs | enforces envelope + approval flags |
| **external-intelligence** (Sense) | Market/competitor/trend/hiring/funding sensing; weekly report | system-state, market-signals, competitors | market-signals, competitors, (trends, intel-reports) | flags low-confidence data |
| **opportunity-intelligence** (Decide) | Deciding what to sell next; offer×segment ranking | system-state, market-signals, competitors, opportunities | opportunities | price floor / positioning need approval |
| **lead-intelligence** (Decide) | Sourcing/enriching/scoring/tiering leads; budget tiers; buying signals | opportunities, leads, external signals | leads | won't lower budget bar when capacity tight |
| **outreach-sales** (Execute) | Outreach drafts, replies, call coaching, proposals, deal scoring | leads, opportunities, deals, competitor pricing | leads (stage), deals, approvals | send/price/proposal/guarantee = human |
| **delivery-learning** (Execute+Learn) | Deal won/lost, delivery planning, case studies, prediction grading | deals, system-state | learning-log, system-state (capacity), proof | sample-size discipline; price/positioning = human |
| **frontend-product** | Building/refining the Next.js command center views | the state files for the view, via `lib/db` | `app/(app)/*`, components | keep approval gates explicit in UI |
| **war-room-report** | The 40+ page AI GTM War Room PDF + diagrams/cheat sheets | prompt + war-room-report.json | output/reports PDF, war-room-report.json | mark draft sections honestly |

### Scoring model (opportunity-intelligence)
`overall = demand*0.30 + competition*0.20 + margin*0.20 + capacity*0.20 + strategic*0.10` (invert competition: less crowding/erosion scores higher). Actions: `push | test | watch | deprioritize`. Worked example must reproduce: **claims automation = push, voice agents = de-prioritize.**

## State files map (`state/`)
`system-state` (agency, goals, capacity, throttle, approvalPolicy) · `run-log` (append-only runs) · `handoffs.md` · `market-signals` · `competitors` · `trends` · `opportunities` · `offers` · `leads` · `deals` · `approvals` · `intel-reports` (weekly report) · `agent-fleet` · `activity-feed` · `learning-log` · `source-weights` · `sequences` · `economics` · `kpis` · `war-room-report` · `build-plan`.
Validator (`scripts/validate_state.py`) requires wrapper shapes: `{opportunities|leads|deals|signals|learning: [...]}`, `{runs:[...]}`, and `system-state` keys `id,name,version,goals,capacity,agency,approvalPolicy`. **Keep those shapes** when editing.

## How to extend
- **New Outreach OS view:** add `app/(app)/<route>/page.tsx` (server component), read via `lib/db` getters, reuse `components/ui` primitives + `app/globals.css` classes; interactive bits go in a `"use client"` subcomponent in the same folder.
- **New product (content/youtube/video/gtm):** it has nav + frontend; to make it real, add `skills/<product>-*/SKILL.md` + `.claude/agents` wrappers + `state/*.json` + `lib/db` getters, mirroring the Outreach OS pattern above.
- **New skill:** create `skills/<name>/SKILL.md` (frontmatter `name` + `description`) and a `.claude/agents/<name>.md` wrapper that points back to it.
```
