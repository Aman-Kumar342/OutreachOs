# 03 — Folder Structure

A **pnpm + Turborepo monorepo**. Web and worker share typed domain packages so
scoring, tier logic, schemas, and connector clients are never duplicated.

```
atlas/
├─ apps/
│  ├─ web/                         # Next.js 15 (App Router) — Vercel
│  │  ├─ app/
│  │  │  ├─ (marketing)/           # public pages
│  │  │  ├─ (auth)/                # login, signup, invite
│  │  │  ├─ (app)/                 # authenticated shell
│  │  │  │  ├─ dashboard/
│  │  │  │  ├─ discover/           # tier selector + search + results
│  │  │  │  ├─ leads/[id]/         # lead detail (audit, scores, outreach)
│  │  │  │  ├─ crm/                # pipeline board (filter by tier)
│  │  │  │  ├─ campaigns/          # saved searches + schedules
│  │  │  │  ├─ reports/            # research/trend/competitor reports
│  │  │  │  ├─ outreach/           # drafts, sequences, sent/replies
│  │  │  │  ├─ settings/           # org, members, connectors, billing
│  │  │  │  └─ layout.tsx          # command palette, global search, nav
│  │  │  ├─ api/                   # route handlers (REST + webhooks)
│  │  │  │  ├─ v1/                 # public-ish REST surface
│  │  │  │  └─ webhooks/apify/     # Apify run-finished webhook
│  │  │  └─ layout.tsx
│  │  ├─ components/               # app-specific UI
│  │  ├─ lib/                      # web-only helpers (supabase browser/server)
│  │  └─ next.config.ts
│  │
│  └─ worker/                      # Node worker — Railway/Fly
│     ├─ src/
│     │  ├─ index.ts               # boots pg-boss, registers handlers
│     │  ├─ orchestrator/          # pipeline state machine, job routing
│     │  ├─ jobs/                  # one file per job type (discover, classify…)
│     │  ├─ agents/                # invokes packages/agents in job context
│     │  ├─ schedulers/            # saved-search → cron registration
│     │  └─ webhooks/              # apify webhook ingestion (if not on web)
│     └─ Dockerfile
│
├─ packages/
│  ├─ db/                          # Drizzle schema + migrations + RLS policies
│  │  ├─ schema/                   # one file per domain (companies, leads…)
│  │  ├─ migrations/
│  │  ├─ policies/                 # RLS SQL
│  │  └─ seed/                     # actor registry, ICP defaults, demo org
│  ├─ core/                        # pure domain logic (no I/O)
│  │  ├─ tiering/                  # tier classification rules
│  │  ├─ scoring/                  # per-tier weighted scoring engine
│  │  ├─ dedup/                    # entity resolution
│  │  ├─ validation/              # Zod schemas (RawEntity, per-source)
│  │  └─ pipeline/                 # stage enum + transitions
│  ├─ agents/                      # the 9 Claude agents
│  │  ├─ runtime/                  # claude client wrapper, structured output, RAG
│  │  ├─ prompts/                  # versioned prompt templates (per tier)
│  │  ├─ market-research/
│  │  ├─ icp/
│  │  ├─ lead-discovery/
│  │  ├─ social-intel/
│  │  ├─ website-analysis/
│  │  ├─ competitor-intel/
│  │  ├─ ai-opportunity/
│  │  ├─ outreach/
│  │  └─ newsletter/
│  ├─ connectors/                  # external service clients
│  │  ├─ base/                     # retry, backoff, logging, monitoring mixin
│  │  ├─ apify/                    # 7 sub-layers (connector/actor-mgmt/…)
│  │  ├─ apollo/
│  │  ├─ gmail/
│  │  ├─ google/                   # sheets, docs, drive
│  │  ├─ claude/
│  │  └─ supabase/
│  ├─ queue/                       # JobQueue interface + pg-boss impl
│  ├─ types/                       # shared TS types + generated DB types
│  ├─ config/                      # env loading/validation (zod), constants
│  └─ ui/                          # shared shadcn components, theme, tokens
│
├─ infra/
│  ├─ supabase/                    # local config, edge functions (if any)
│  ├─ vercel/
│  └─ docker/
│
├─ docs/                           # THIS design set (00–13)
├─ scripts/                        # dev tooling, codegen, db reset
├─ .github/workflows/              # CI: typecheck, test, migrate-check, deploy
├─ turbo.json
├─ pnpm-workspace.yaml
└─ package.json
```

## Conventions

- **No business logic in `apps/`** beyond wiring; it lives in `packages/core`,
  `packages/agents`, `packages/connectors`.
- **`packages/core` is pure** (no network/DB) → fully unit-testable, the home of
  tier rules and scoring.
- **Single source of types** in `packages/types`; DB types generated from schema.
- **Every connector extends `packages/connectors/base`** to inherit retry,
  logging, and monitoring — satisfying the "each connector must support auth,
  retry, logging, error handling, monitoring" requirement uniformly.
- **Prompts are versioned files** (not inline strings) so agent behavior is
  reviewable and diffable.
