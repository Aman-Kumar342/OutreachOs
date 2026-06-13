# 02 — System Architecture

## 1. Architectural Style

A **modular monolith on the web tier + asynchronous worker tier**, sharing one
Postgres (Supabase). This gives SaaS-grade isolation and scale without premature
microservice sprawl. Boundaries are drawn so any module (e.g. the worker tier or
the agent runtime) can be extracted into its own service later without rewrites.

```
                                  ┌────────────────────────────────────────┐
                                  │            CLIENTS (browser)            │
                                  │  Next.js 15 App Router (RSC + Client)   │
                                  └───────────────┬────────────────────────┘
                                                  │ HTTPS (App Router routes, RSC, Server Actions)
                ┌─────────────────────────────────▼─────────────────────────────────┐
                │                         WEB TIER (Vercel)                           │
                │  • UI (shadcn/Tailwind/Framer)                                      │
                │  • API routes / Server Actions (auth, validation, RLS context)      │
                │  • Realtime subscriptions (Supabase channels)                       │
                │  • Enqueues jobs (never runs heavy work inline)                      │
                └───────┬───────────────────────────────────────┬─────────────────────┘
                        │ SQL (RLS as user)                      │ enqueue / read
                        ▼                                        ▼
        ┌───────────────────────────────┐         ┌──────────────────────────────────┐
        │      SUPABASE / POSTGRES       │◄────────┤        QUEUE (pg-boss)            │
        │  • App tables (RLS)            │  SQL    │  • per-tier priority queues       │
        │  • Auth, Storage, Realtime     │ (svc    │  • scheduled (cron) jobs          │
        │  • Vector (pgvector) for RAG   │  role)  │  • dead-letter + retry            │
        └───────────────┬────────────────┘         └───────────────┬──────────────────┘
                        ▲                                           │ dequeue
                        │ persist                                   ▼
                        │                         ┌──────────────────────────────────────┐
                        │                         │        WORKER TIER (Railway/Fly)       │
                        │                         │  Orchestrator + Agent Runtime           │
                        └─────────────────────────┤  • 9 Agents (Claude)                    │
                                                  │  • Connector clients                     │
                                                  │  • Scoring engine                        │
                                                  │  • Pipeline state machine                │
                                                  └───────┬───────────────┬────────────────┘
                                                          │               │
                          ┌───────────────────────────────▼──┐     ┌──────▼─────────────────────┐
                          │        EXTERNAL DATA & AI          │     │     EXTERNAL DELIVERY       │
                          │  Apify (actors/datasets/webhooks)  │     │  Gmail, Google Drive/Docs/  │
                          │  Apollo, Claude API                │     │  Sheets                     │
                          └────────────────────────────────────┘     └─────────────────────────────┘
```

## 2. Logical Layers

| Layer | Responsibility | Where it runs |
|-------|----------------|---------------|
| **Presentation** | UI, RSC rendering, realtime, optimistic updates | Web (Vercel) |
| **Application/API** | Auth, request validation (Zod), RLS context, enqueue, read models | Web (Vercel) |
| **Orchestration** | Pipeline state machine, job routing, per-tier scheduling | Worker |
| **Agent Runtime** | The 9 Claude agents, prompt assembly, tool calls, structured output | Worker |
| **Connector Layer** | Apify/Apollo/Gmail/Google/Claude clients (auth, retry, log) | Worker (+ thin read clients on web) |
| **Domain Services** | Scoring, tier classification, dedup, validation | Worker (pure, testable) |
| **Persistence** | Postgres schema, RLS, migrations, storage | Supabase |
| **Observability** | Sentry, cost ledger, connector/agent run logs | Cross-cutting |

## 3. Apify Intelligence Layer (the 7 sub-layers required)

This is the spine of data acquisition. Each sub-layer is a service module.

1. **Connector Layer** — typed Apify client: start runs, poll, fetch datasets,
   handle webhooks, manage tokens (BYO or managed). Backoff + idempotency keys.
2. **Actor Management Layer** — registry of actors (`apify_actors` table) mapping
   *tier + source + country* → actor id + default input. Versioned inputs.
3. **Scheduling Layer** — saved searches → cron jobs → enqueue discovery jobs at
   the right cadence with tier-priority.
4. **Dataset Processing Layer** — stream Apify dataset items → normalize to
   internal `RawEntity` shape → map to companies/contacts.
5. **Data Validation Layer** — Zod schemas per source; reject/quarantine malformed
   items; email/phone/URL validation; required-field gates.
6. **Deduplication Layer** — entity resolution by domain, normalized name+geo,
   email, and fuzzy match; merge into canonical company/contact.
7. **Monitoring Layer** — track `apify_runs` status, item counts, cost, error
   rates; alert on actor failures / cost spikes.

See [Connector Design](06-CONNECTOR-DESIGN.md) and [Data Flow](09-DATA-FLOW.md).

## 4. Agent Runtime

- Agents are **stateless functions** `(input, context) → structured output`,
  invoked by the orchestrator. Each agent run is recorded in `agent_runs` with
  model, tokens, cost, latency, status, and input/output references.
- Agents use **Claude tool-use / structured outputs** (JSON schema enforced).
- Model routing: Opus for Market Research, Competitor, AI Opportunity, Outreach
  (reasoning-heavy); Sonnet for high-volume classification/enrichment.
- Prompt caching used for tier ICP definitions and org context (cost control).
- RAG: pgvector store for industry knowledge, past audits, and ICP docs.

## 5. Pipeline State Machine (Local Business Acquisition Engine)

```
TIER_SELECTED → DISCOVERED → CLASSIFIED → QUALIFIED → AUDITED
   → OPPORTUNITIES_DETECTED → AUDIT_GENERATED → OUTREACH_GENERATED
   → IN_CRM → (CONTACTED → INTERESTED → MEETING_BOOKED → PROPOSAL_SENT → WON/LOST)
```

Each transition is a job. State stored on `leads.pipeline_stage` +
`activities` audit trail. Failures route to a per-stage retry/dead-letter.

## 6. Multi-Tenancy Model

- Single shared database; **`organization_id` on every tenant table**; Postgres
  **RLS** enforces isolation using the authenticated user's org claim.
- Workers act with the service role but **always pass an explicit org filter**
  and run inside a `set_config('request.org_id', ...)` guard for defense-in-depth.
- Connector credentials are per-org, encrypted (see Security).

## 7. Build vs. Buy

| Need | Decision | Rationale |
|------|----------|-----------|
| Auth | Supabase Auth | Built-in, JWT + RLS integration |
| Queue | pg-boss on Postgres | No extra infra in v1; SQL-native; upgradable |
| Realtime | Supabase Realtime | Native to stack |
| Scraping | Apify | Required; 100+ actors, managed infra |
| Vector | pgvector | Same DB; no separate vector store |
| Errors | Sentry | Required |
| Email send | Gmail API | Use user inbox in v1 |

## 8. Key Architectural Decisions (ADRs, summarized)

- **ADR-1:** Modular monolith + worker tier, not microservices. *Reversible.*
- **ADR-2:** pg-boss over Redis/BullMQ in v1 to avoid extra infra; abstract the
  queue behind a `JobQueue` interface so it's swappable.
- **ADR-3:** Apify-first, but behind a `DiscoverySource` interface so non-Apify
  sources (direct APIs) can be added.
- **ADR-4:** BYO API keys first (Apify/Claude) with managed-key upgrade path.
- **ADR-5:** All agent outputs are JSON-schema-validated; no free-text parsing.
- **ADR-6:** Tier is a first-class enum on companies/leads/scores/campaigns/queues.
