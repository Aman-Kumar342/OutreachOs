# 08 — Queue Architecture

## 1. Engine

- **pg-boss** on the Supabase Postgres (v1) — durable, transactional, no extra
  infra. Abstracted behind a `JobQueue` interface (`packages/queue`) so it can be
  swapped for BullMQ/SQS at scale (Phase 3) without touching job handlers.
- Jobs are JSON payloads with `orgId`, typed by job name, with retry/backoff and
  dead-letter built in.

## 2. Per-tier prioritization (required)

pg-boss supports integer `priority` (higher = sooner). We map tier → priority so
**Tier A is processed first**, then B, C, D. Within a tier, `priority_score`
breaks ties.

```
priority = TIER_BASE[tier] + round(priority_score)      // 0..100 added
TIER_BASE = { A: 4000, B: 3000, C: 2000, D: 1000 }
```

To prevent starvation of D, a **fair-share scheduler** reserves a minimum share
of worker concurrency per tier (e.g. A 50%, B 25%, C 15%, D 10%) — so smaller
tiers always make progress. This operationalizes "never exclude smaller tiers."

## 3. Queues (by job type)

| Queue | Job | Concurrency | Retries | Notes |
|-------|-----|:-----------:|:-------:|-------|
| `discovery` | `discover`, `process_dataset` | 8 | 3 | Apify I/O bound |
| `enrich`    | `classify`, `enrich_contact` | 16 | 3 | Sonnet, high volume |
| `analysis`  | `audit`, `social_intel`, `competitor` | 6 | 2 | crawl + Opus |
| `opportunity`| `detect_opportunities` | 6 | 2 | Opus |
| `scoring`   | `score_lead` | 16 | 3 | pure compute, fast |
| `outreach`  | `generate_outreach`, `send_email` | 6 | 3 | Opus + Gmail |
| `reports`   | `market_research`, `newsletter`, `competitor_report` | 2 | 2 | scheduled |
| `schedule`  | `run_saved_search` (cron) | 4 | 1 | fans out discovery |
| `maintenance`| `healthcheck`, `dedupe_sweep`, `cost_rollup` | 2 | 1 | cron |

Each queue has a **dead-letter** companion (`<queue>.dlq`) for inspection/replay.

## 4. The discovery → conversion pipeline as jobs

```
run_saved_search (cron)
   └─► discover (per tier, per source)         [priority by tier]
          └─► (Apify webhook) process_dataset
                 ├─► validate + dedup (inline in handler)
                 └─► classify (per company)    → tier set
                        └─► audit (or no-website flag for D)
                               └─► detect_opportunities
                                      └─► score_lead
                                             └─► generate_outreach (optional/auto)
                                                    └─► lead lands in CRM (lead_found)
```

Each arrow = an enqueue. Handlers are **idempotent** (keyed by run/company/lead +
stage) so retries and duplicate webhooks are safe. State recorded on
`leads.pipeline_stage` + `activities`.

## 5. Scheduling layer

- Saved searches with `cadence != manual` register a cron entry (stored as
  `cron` + `timezone`; e.g. `0 7 * * 1` = "Dental AU Tier A" Monday 07:00).
- A single `schedule.tick` cron (every minute) scans `saved_searches` where
  `next_run_at <= now()` and enqueues `run_saved_search`, then advances
  `next_run_at`. (Avoids per-search OS crons; all in DB.)
- Report agents (daily/weekly) scheduled the same way.

## 6. Reliability

- **At-least-once** delivery + idempotent handlers = effectively-once outcomes.
- **Backoff:** exponential w/ jitter; max attempts per queue (table above).
- **Dead-letter + replay** UI in admin (Phase 2).
- **Poison-pill protection:** payloads exceeding retry land in DLQ with full
  error context (Sentry breadcrumb attached).
- **Budget guard:** before any Claude/Apify job runs, the handler checks
  `usage_ledger` vs `organizations.budget_caps`; over-cap jobs are paused
  (re-queued with delay) and the org is alerted — protects cost at scale.

## 7. Concurrency & scaling

- Worker process pulls from queues respecting per-tier fair-share.
- Horizontal scale: run N worker instances; pg-boss locks ensure no double-processing.
- Phase 3: move hot queues (enrich/scoring) to a dedicated broker if Postgres
  queue contention appears; interface unchanged.

## 8. Observability

- Every job → start/finish logged; agent jobs write `agent_runs`, connector calls
  write `connector_logs`.
- Metrics: queue depth, wait time, processing time, failure rate, per-tier
  throughput — surfaced on an internal ops dashboard + Sentry alerts.
