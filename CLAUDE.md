# OutreachOS + Atlas — Project Context

An integrated B2B outreach/sales platform split across **two repos that share ONE Supabase project**.
OutreachOS is the brain/dashboard; Atlas is the worker engine. Loosely coupled — the contract is the
shared DB schema, not Atlas internals.

| | OutreachOS (this repo) | Atlas |
|---|---|---|
| Path | `D:\Work\Outreachos\OutreachOs` | `D:\Work\Outreachos\Atlas` |
| Role | Next.js 14 command-center dashboard (strategy, review, control) | NestJS backend engine (sourcing, enrichment, scoring, email + LinkedIn outreach) |
| Stack | Next 14 App Router, React 18, TS, Supabase JS | NestJS 10, BullMQ 5 (Upstash Redis), Drizzle 0.36 (Supabase Postgres), pnpm monorepo |
| Git | github.com/shivam-varshney17/OutreachOs (`master`) | github.com/edzze-09/Atlas (`main`) |
| Run via | `.env.local` | `.env` (repo root) |

## How they connect
Shared Supabase project `enhkqbfybfhdgkkmwxxo`. Two paths from OutreachOS → Atlas:
1. **Read/sync:** `lib/atlas/sync.mjs` + `npm run sync:atlas` reads Atlas `leads`/`companies`/`contacts` (service role) → OutreachOS `app_state`. One-way, read-only on Atlas.
2. **Drive/API:** UI → `app/api/atlas/**` proxy routes → `lib/atlas/client.ts` (`atlasFetch`) → Atlas REST. `atlasFetch` signs in as the **bridge user** (`bridge@outreachos.app`, creds in `.env.local` as `ATLAS_USER_EMAIL`/`PASSWORD`) for a Supabase JWT, passes it as a Bearer, **retries once on 401** (cold-token self-heal), and uses `cache:"no-store"`. `ATLAS_API_URL=http://localhost:4000`.

## Running it — 3 processes
| Process | Command | Port |
|---|---|---|
| Dashboard | `npm run dev` (own terminal) | 3000 |
| Atlas backend | `node Atlas/start-atlas.mjs` (detached; ~1–2 min swc cold-compile; auto-kills stale instances) | 4000 |
| LinkedIn session owner | `node scripts/linkedin_session.mjs` (OWN terminal, headed Chromium, stays logged in) | — |

One-click launcher: `D:\Work\Outreachos\start-all.bat`. Verify: dashboard at http://localhost:3000, Atlas health at http://localhost:4000/health.

### Critical gotchas
- **NEVER run `next build` while `next dev` is running** — they share `.next`; the build wipes the dev server's CSS (pages render as unstyled HTML) and fails with `PageNotFoundError: /_document`. Recover: kill :3000 → `rm -rf .next node_modules/.cache` → `npm run dev`. To verify a prod build, stop dev first. For type-checking without a build, use `npx tsc --noEmit`.
- **Atlas dies on internet blips** (loses Upstash Redis / Supabase). When it's down, every Atlas-backed page 502s — restart with `node Atlas/start-atlas.mjs`.
- **Atlas typecheck has a ~91-error baseline** (it runs via swc-node, no build-time typecheck). "Clean" = 91, zero NEW errors in touched files. OutreachOS target = **0** errors.
- Secrets live in `.env` (Atlas) + `.env.local` (OutreachOS) — both gitignored. Never commit them.

## Subsystems
- **Cold-outreach pipeline — Claude Code IS the brain (no DeepSeek/NVIDIA/LLM-in-Atlas).** When the user says *"generate leads in `<niche>`"*, Claude Code runs the whole pipeline via the **`generate-leads` skill** (`.claude/skills/generate-leads/SKILL.md`): source (Apify/free scouts) → enrich → **score/filter** (the `leadgen-qualify` workflow, A/B/C tiers) → **promote to the persistent `leads` table** (so leads DON'T vanish — the candidate pool `app_state['lead-candidates']` is niche-scoped + replaced) → **website-gap analysis** (Claude WebFetches the site) → **offers** (`write_lead_offer.mjs`) → **cold-email drafts** (`write_lead_draft.mjs` → Atlas `outreach_drafts`). Everything lands in **Mail Studio → Outbox**, send-ready. Atlas is dumb infra: source, store, send, poll. **Never trigger Atlas's dormant AI graphs (`/prepare`, `/discover/analyze`).**
- **Mail Studio** (`/mail`): the home for all cold-email — Outbox (gap→offer→draft→Approve & send over the persistent `leads`), Dashboard (Action Board + Inbox), Mailboxes (Gmail/SMTP, creds encrypted in DB not env), Campaigns, Guardrails, Rules, Suppressions. Reply sentiment is **neutral by default** (no LLM); ask Claude Code to "triage the inbox" to classify + route on demand. Sending engine (SMTP/IMAP, sequence, guardrails) is Atlas's.
- **LinkedIn Studio** (`/linkedin-studio`): self-hosted LinkedIn outreach via the MIT `linkedin-agent-cli` sidecar (**always subprocess, never imported**). Atlas code in `apps/api/src/linkedin/` — L0 bridge, L1 scout, L2 guardrail (window/warm-up/jitter/circuit-breaker), L3 sequence executor. **Self-contained flow:** search → `linkedin_discoveries` table (the Studio's own store) → Discover tab shows the persistent list → "Outreach" promotes (synthetic per-person company `li:<handle>` + lead) → Outreach tab → draft + start the connect→message→follow-up sequence → Dashboard. Tabs: Dashboard, Discover, Outreach, Accounts, Guardrails.
  - Session owner (headed Chromium) **must run in its own terminal** (agent-launched dies on console events). Login is **password-optional** — log in manually in the browser; cookies persist. Guardrail window defaults Mon–Fri 9–17 ET (pauses weekends/off-hours). Fresh accounts hit LinkedIn's search throttle fast — keep runs small.

## Directory map
- **OutreachOS:** `app/(app)/**` (pages: linkedin-studio, mail, leads, outreach, content, twitter/x, youtube, reddit…), `app/api/atlas/**` (Atlas proxies), `lib/atlas/` (client + sync), `components/`, `scripts/` (atlas_*, linkedin_*, twitter_*…), `state/*.json` (durable state, also synced to Supabase), `docs/`.
- **Atlas:** `apps/api/src/{linkedin,scout,outreach,sending,enrichment,suppression,pipeline,queue}/`, `packages/db/src/schema/` (Drizzle), `packages/db/policies/*.sql` (numbered migrations, applied via psql or a postgres.js runner). Restart: `node start-atlas.mjs`.

## Conventions
- OutreachOS state files (`state/*.json`) are tracked + mirror Supabase `app_state` — editing JSON alone isn't enough; sync to Supabase and clear `.next` cache.
- Atlas migrations: add a numbered `packages/db/policies/NNN_*.sql`, apply against `DIRECT_URL`. `companies.dedup_key` / `companies.domain` have **partial** unique indexes (`where ... is not null`) — Drizzle `onConflict` can't target them; use check-then-insert.
