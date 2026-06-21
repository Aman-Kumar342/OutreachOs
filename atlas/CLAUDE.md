# Atlas — Backend Engine (Context)

Part of the **OutreachOS + Atlas** platform. Atlas is the worker engine; **OutreachOS**
(`D:\Work\Outreachos\OutreachOs`, Next.js dashboard) is the control surface. They share ONE Supabase
project (`enhkqbfybfhdgkkmwxxo`) — the contract is the DB schema. See OutreachOS's `CLAUDE.md` for the
whole-system picture.

## What Atlas does
B2B lead sourcing / enrichment / scoring, email sending + sequencing, and the LinkedIn outreach engine.
**NestJS 10 + BullMQ 5** (Upstash Redis queues) **+ Drizzle 0.36** (Supabase Postgres). pnpm monorepo:
`apps/api` (API + queue workers) and `packages/db` (Drizzle schema + SQL migrations).

## Run
- **`node start-atlas.mjs`** (preferred) — spawns the API **detached** (survives the shell + console
  signals), auto-kills any stale instance first, logs to `~/atlas.out`, binds **:4000**. Allow ~1–2 min
  swc cold-compile before routes map. (`run_in_background` / foreground launches get torn down when the
  parent shell runs its next command — use the detached launcher or your own terminal.)
- Alt: `pnpm --filter @atlas/api dev` (foreground). Loads repo-root `.env` via dotenv. Health: `GET /health`.
- **Typecheck:** `pnpm --filter @atlas/api typecheck` (or `cd apps/api && npx tsc --noEmit`) — there's a
  **~91-error pre-existing baseline** (swc-node runs without a build-time typecheck). "Clean" = 91 with
  zero NEW errors in touched files.
- **DB:** numbered migrations in `packages/db/policies/NNN_*.sql`, applied against `$DIRECT_URL` (psql, or
  a small `postgres`-js runner — psql isn't installed locally). Schema is Drizzle in `packages/db/src/schema/`.

## Key modules (`apps/api/src/`)
- **`linkedin/`** — LinkedIn channel over the MIT `linkedin-agent-cli` sidecar (**always subprocess,
  never imported**). `linkedin-cli.service` (L0 bridge), `linkedin-scout.service` (L1 + `linkedin_discoveries`
  store + promote→lead), `linkedin-policy.service` (L2 guardrail: window/warm-up/jitter/breaker),
  `linkedin-sequence.service`+`.processor` (L3 executor), `linkedin.controller`, `linkedin.module`.
- **`scout/`** — lead-gen sourcing + candidate pool (`app_state['lead-candidates']`), tiered A/B/C.
- **`outreach/`** + **`sending/`** — email sequences, SMTP/IMAP clients, reply poll, auto-reply rules,
  bounce, sending policy.
- `enrichment/`, `suppression/`, `pipeline/`, `queue/` (BullMQ constants/workers).

## Gotchas
- Internet blips drop the Redis/Supabase connections and Atlas crashes — restart with `node start-atlas.mjs`.
- `companies.dedup_key` and `companies.domain` unique indexes are **PARTIAL** (`where ... is not null`),
  so Drizzle `onConflict` can't target them ("no unique constraint matching ON CONFLICT") — use
  check-then-insert for those.
- Secrets live in `.env` (gitignored). The bridge user `bridge@outreachos.app` is how OutreachOS auths to this API.
- LinkedIn verbs hit ONE bound browser session — the cli service serializes every spawn; the session owner
  is launched + kept alive in the operator's terminal (headed Chromium), not by the API.
