# ATLAS — AI Agency Operating System

Autonomous business-development platform for AI automation agencies.
Discover → research → qualify → prioritize → convert prospects across four tiers
(A/B/C/D) and seven target markets.

> **Status:** Active development — NestJS backend + 9 LangGraph agents built.

## Architecture

```
Vercel (free)           Railway (~$5/mo)              Upstash (free)       Supabase (free)
┌──────────┐           ┌──────────────────┐           ┌─────────┐         ┌──────────┐
│ Next.js  │──REST──► │ NestJS API        │◄────────►│  Redis  │         │ Postgres │
│ Frontend │           │ + BullMQ (9 q's)  │           │ (BullMQ)│         │ + Auth   │
│          │           │ + 9 LangGraph     │           └─────────┘         │ + Realtime│
│          │           │   AI agents       │──────────────────────────────►│ (26 tables)│
└──────────┘           │ + Swagger /docs   │                               └──────────┘
                       └──────────────────┘
```

## Read the design first

All 13 architecture docs live in [docs/](docs/). Start at [docs/00-OVERVIEW.md](docs/00-OVERVIEW.md).

## Local setup

Prereqs: Node 20.11+, pnpm 9+, a Supabase project, Redis (local or Upstash).

```bash
pnpm install
cp .env.example .env   # fill in DATABASE_URL, SUPABASE_*, ATLAS_ENC_KEY, REDIS_URL

# Database
pnpm db:push                                           # apply Drizzle schema
psql "$DIRECT_URL" -f packages/db/policies/000_extensions.sql
psql "$DIRECT_URL" -f packages/db/policies/001_helpers.sql
psql "$DIRECT_URL" -f packages/db/policies/002_rls.sql
psql "$DIRECT_URL" -f packages/db/seed/actors.sql      # seed Apify actor registry

# Run
pnpm --filter @atlas/api dev    # NestJS backend on :4000 (Swagger at /docs)
pnpm --filter @atlas/web dev    # Next.js frontend on :3000
```

## Workspace

| Path | Purpose |
|------|---------|
| `apps/api` | **NestJS backend** — API controllers, BullMQ processors, 9 LangGraph agents |
| `apps/web` | **Next.js frontend** — UI only (auth, dashboard, discover, leads, CRM) |
| `packages/db` | Drizzle schema (26 tables) + RLS policies + actor seed |
| `packages/core` | Pure domain logic (tiering rules, scoring engine, pipeline FSM) |
| `packages/connectors` | BaseConnector + Apify (7 sub-layers) + crypto + credentials |
| `packages/queue` | Queue types + tier-priority calculator (BullMQ managed by NestJS) |
| `packages/types` | Typed job payloads |
| `packages/config` | Zod env validation |
| `packages/ui` | TierSelector, ScorePill, TierBadge (shared React components) |

## Key URLs (when running)

| URL | What |
|-----|------|
| http://localhost:3000 | Frontend (Next.js) |
| http://localhost:4000 | Backend API (NestJS) |
| http://localhost:4000/docs | Swagger API docs |
| http://localhost:4000/health | Health check |
| http://localhost:4000/admin/queues | Bull Board (queue dashboard) |

## Scripts

```bash
pnpm typecheck                         # type-check all packages
pnpm test                              # run unit tests
pnpm --filter @atlas/core test         # scoring + tiering tests only
pnpm db:push                           # push schema to DB (dev)
pnpm db:generate                       # generate Drizzle migration SQL
```

## The 9 AI Agents

| # | Agent | Model | Queue |
|---|-------|-------|-------|
| 1 | Market Research | DeepSeek V4 Pro | reports |
| 2 | ICP | Claude Sonnet (Bedrock) | reports |
| 3 | Lead Discovery | DeepSeek V4 Flash | enrich |
| 4 | Social Intel | Claude Sonnet (Bedrock) | analysis |
| 5 | Website Analysis | DeepSeek V4 Pro | analysis |
| 6 | Competitor Intel | DeepSeek V4 Pro | analysis |
| 7 | AI Opportunity | DeepSeek V4 Pro | opportunity |
| 8 | Outreach | Claude Sonnet (Bedrock) | outreach |
| 9 | Newsletter | DeepSeek V4 Pro | reports |
