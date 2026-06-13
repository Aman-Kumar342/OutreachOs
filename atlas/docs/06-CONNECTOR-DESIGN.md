# 06 — Connector Design

Every connector extends a shared `BaseConnector` so all of them uniformly support
**authentication, retry logic, logging, error handling, and monitoring** — the
explicit requirement.

## 1. BaseConnector contract

```ts
abstract class BaseConnector {
  constructor(protected orgId: string, protected creds: ConnectorCreds) {}

  // Wraps every external call:
  protected async call<T>(op: string, fn: () => Promise<T>, opts?: {
    retries?: number;            // default 3
    backoff?: 'exp' | 'fixed';   // default exp w/ jitter
    idempotencyKey?: string;
    costCents?: number;
  }): Promise<T> {
    // 1. start timer
    // 2. attempt fn(); on 429/5xx/network → retry w/ backoff+jitter
    // 3. on success → write connector_logs(status=succeeded, latency, cost)
    // 4. on final failure → connector_logs(status=failed, error) + Sentry + throw typed error
    // 5. increment usage_ledger(cost) and enforce org budget_caps (throw BudgetExceeded)
  }

  abstract healthcheck(): Promise<boolean>;   // monitoring
}
```

Cross-cutting guarantees: typed errors (`ConnectorError`, `RateLimited`,
`AuthError`, `BudgetExceeded`), circuit-breaker per connector per org, and a
`connector_logs` row for every operation.

## 2. Apify Connector (primary, 7 sub-layers)

| Sub-layer | Module | Responsibility |
|-----------|--------|----------------|
| Connector | `apify/client.ts` | start run, poll/await, fetch dataset (paged), register webhook; token mgmt (BYO/managed) |
| Actor Management | `apify/registry.ts` | resolve `(tier, source, country)` → actor + default input from `apify_actors`; validate input vs `input_schema` |
| Scheduling | `apify/scheduler.ts` | saved_search cron → enqueue discovery jobs with tier priority |
| Dataset Processing | `apify/dataset.ts` | stream items → normalize to `RawEntity` |
| Validation | `apify/validate.ts` | per-source Zod; quarantine invalid; email/url/phone checks |
| Deduplication | `apify/dedup.ts` (uses `core/dedup`) | resolve to canonical company/contact |
| Monitoring | `apify/monitor.ts` | track `apify_runs`/`apify_datasets`, cost, error rate, alerts |

**Source → actor routing matrix (seed defaults in `apify_actors`):**

| Tier | Sources (actors) |
|------|------------------|
| A/B | Google Maps, Apollo, LinkedIn, Crunchbase, business directories |
| C | Twitter/X, Instagram, YouTube, newsletter directories, Product Hunt, course platforms |
| D | Google Maps (no-website filter), local directories, Facebook business pages |

**Webhook flow:** Apify run-finished → `POST /api/webhooks/apify` → verify
signature → mark `apify_runs.succeeded` → enqueue `process_dataset` job. (Polling
fallback if webhook missing.)

**Idempotency:** `apify_runs.apify_run_id` is unique; re-delivered webhooks and
retried fetches never double-insert.

## 3. Apollo Connector

- Company + contact enrichment and decision-maker lookup.
- Ops: `enrichCompany`, `enrichPerson`, `searchPeople`.
- Used by Lead Discovery (Tier A/B) to fill emails/titles/decision-makers.
- Rate-limit aware; results merged via dedup layer.

## 4. Gmail Connector

- OAuth2 (per-user/org); scopes: send, read (for reply tracking).
- Ops: `send`, `getThread`, `watch` (push for replies), `listMessages`.
- Sends outreach drafts; ingests replies → `emails` + updates lead stage
  (`contacted`→`interested` on reply).
- Respects per-inbox daily send caps + suppression list.

## 5. Google Connector (Sheets / Docs / Drive)

- OAuth2; one client, three facets.
- Ops: `exportReportToDoc`, `appendLeadsToSheet`, `createFolder`, `uploadFile`.
- Used to export audits/reports (Docs), bulk lead exports (Sheets), store assets
  (Drive). Report `doc_url` saved on `website_audits`/`research_reports`.

## 6. Claude Connector

- Wraps the Anthropic SDK for the Agent Runtime.
- Features: **prompt caching**, tool-use/structured outputs, model routing
  (Opus/Sonnet), streaming for long reports, token+cost accounting → `agent_runs`
  + `usage_ledger`.
- Retry on 429/overloaded with backoff; budget guard aborts before spend over cap.

## 7. Supabase Connector

- DB (Drizzle), Auth (JWT/RLS), Storage (assets), Realtime (dashboard/CRM live
  updates).
- Web tier uses the **anon/auth** client (RLS as user); worker uses the
  **service role** client with explicit org scoping.

## 8. Credential Storage & Auth Modes

- Secrets stored **encrypted** in `connector_credentials` (AES-GCM; key in env /
  KMS — see Security).
- **BYO mode** (v1 default): org provides Apify + Claude keys.
- **Managed mode** (upgrade): platform keys, metered to org via `usage_ledger`.
- OAuth connectors (Gmail/Google) store refresh tokens encrypted; auto-refresh.

## 9. Monitoring & Health

- `healthcheck()` per connector run by a scheduled job → status surfaced in
  Settings → Connectors.
- Alerts (Sentry + dashboard) on: actor failure rate, auth expiry, budget 80%/100%,
  reply-webhook lapse.
