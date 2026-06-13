# 07 — API Design

## 1. Surface & Conventions

- **Transport:** Next.js App Router route handlers under `/api/v1/*` (REST) +
  Server Actions for form mutations + Supabase client reads (RLS) for live data.
- **Auth:** Supabase JWT (cookie for web, `Authorization: Bearer` for API keys).
  Every request resolves `{ userId, orgId, role }`; org scoping enforced by RLS.
- **Validation:** Zod on every input; typed errors.
- **Responses:** `{ data, error, meta }`. Cursor pagination
  (`?cursor=&limit=`). Errors: `{ error: { code, message, details } }`,
  standard HTTP codes.
- **Idempotency:** mutating POSTs accept `Idempotency-Key` header.
- **Rate limiting:** per-org token bucket; heavy ops return `202 Accepted` + job id.
- **Versioning:** path-versioned (`/v1`).

## 2. Resource Endpoints (REST)

### Discovery & Search
```
POST   /v1/discover                 # run a discovery search (tiers, filters) → enqueues, returns job
       body: { tiers:[A..], countries:[], aiGaps:[], minScore, query }
GET    /v1/leads                     # list w/ filters: tier, stage, score, country, source, sort
GET    /v1/leads/:id                 # full lead (company, contacts, scores, audit, opps, drafts)
PATCH  /v1/leads/:id                 # update stage, owner, status
POST   /v1/leads/:id/rescore         # enqueue scoring
GET    /v1/companies/:id
GET    /v1/contacts/:id
```

### Saved Searches / Campaigns
```
GET    /v1/saved-searches
POST   /v1/saved-searches            # { name, tiers, countries, aiGaps, minScore, query, cadence, cron }
PATCH  /v1/saved-searches/:id        # edit / toggle is_active / schedule
DELETE /v1/saved-searches/:id
POST   /v1/saved-searches/:id/run    # run now
```

### Intelligence & Audits
```
POST   /v1/leads/:id/audit           # enqueue website analysis
GET    /v1/leads/:id/audit
POST   /v1/leads/:id/opportunities   # enqueue AI opportunity detection
GET    /v1/leads/:id/competitors
POST   /v1/leads/:id/social-intel
GET    /v1/reports?kind=daily|weekly|opportunity|competitor|market_gap|industry
POST   /v1/reports/market-research   # enqueue market research run
GET    /v1/trends
```

### Outreach
```
POST   /v1/leads/:id/outreach        # generate per-tier drafts (channel optional)
GET    /v1/leads/:id/outreach        # list drafts
PATCH  /v1/outreach-drafts/:id       # edit a draft
POST   /v1/outreach-drafts/:id/send  # send via Gmail connector
GET    /v1/outreach-campaigns
POST   /v1/outreach-campaigns        # { name, targetTiers, channel, sequence, savedSearchId }
```

### CRM
```
GET    /v1/pipeline                   # board data, grouped by stage, filter by tier
GET    /v1/pipeline/metrics           # per-tier count + revenue potential
POST   /v1/leads/:id/tasks
POST   /v1/leads/:id/notes
POST   /v1/leads/:id/meetings
GET    /v1/activities?leadId=
```

### Dashboard
```
GET    /v1/dashboard                  # aggregated widgets (see UI doc)
       → new leads by tier, high-intent, opportunities, AI opps,
         competitor alerts, emails/replies/meetings, pipeline by tier,
         trends, active saved searches
```

### Connectors & Admin
```
GET    /v1/connectors                 # status + health per connector
POST   /v1/connectors/:kind           # save credentials (encrypted)
POST   /v1/connectors/:kind/test      # healthcheck
GET    /v1/org / PATCH /v1/org        # settings, budget caps
GET    /v1/org/members / POST invite / PATCH role / DELETE
GET    /v1/usage                      # cost ledger (apify/claude per period)
GET    /v1/actors                     # apify actor registry
POST   /v1/actors                     # add/override actor mapping
```

### Webhooks (no user auth; signed)
```
POST   /api/webhooks/apify            # run-finished → process dataset
POST   /api/webhooks/gmail            # push notifications (replies)
POST   /api/webhooks/stripe           # (v1.1 billing)
```

## 3. Async pattern (the important one)

Heavy endpoints **never** do work inline:

```
POST /v1/discover
  → validate → create apify_run(queued) → enqueue job → 202 { jobId, runId }
Client subscribes (Supabase Realtime) to apify_runs / leads for live updates.
GET /v1/jobs/:id  → status polling fallback
```

## 4. Internal worker API (job contracts)

Job payloads are typed and versioned. Examples:

```ts
type DiscoverJob   = { orgId; savedSearchId?; tiers:Tier[]; countries; aiGaps; query };
type ProcessDataset= { orgId; apifyRunId };
type ClassifyJob   = { orgId; companyId };
type AuditJob      = { orgId; leadId };
type OpportunityJob= { orgId; leadId };
type ScoreJob      = { orgId; leadId };
type OutreachJob   = { orgId; leadId; channel? };
type ReportJob     = { orgId; kind: ReportKind };
```

See [Queue Architecture](08-QUEUE-ARCHITECTURE.md) for routing & priority.

## 5. Auth & Roles (endpoint guards)

| Capability | viewer | member | admin | owner |
|------------|:------:|:------:|:-----:|:-----:|
| Read leads/reports/dashboard | ✅ | ✅ | ✅ | ✅ |
| Run discovery / generate outreach | – | ✅ | ✅ | ✅ |
| Send outreach | – | ✅ | ✅ | ✅ |
| Manage saved searches/campaigns | – | ✅ | ✅ | ✅ |
| Manage connectors/credentials | – | – | ✅ | ✅ |
| Manage members/billing/org | – | – | partial | ✅ |

## 6. Error Codes (canonical)

`unauthorized`, `forbidden`, `not_found`, `validation_failed`,
`rate_limited`, `budget_exceeded`, `connector_error`, `conflict`,
`internal_error`.
