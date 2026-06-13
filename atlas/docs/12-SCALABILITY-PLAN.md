# 12 — Scalability Plan

Targets: **100+ Apify actors, 1M+ records, 100k+ leads, multi-tenant,
queue-based, webhook-driven, per-tier prioritization.**

## 1. Scaling Dimensions & Levers

| Dimension | Bottleneck | Lever |
|-----------|-----------|-------|
| Discovery volume | Apify run throughput + cost | Per-tier queues, fair-share, actor concurrency caps, batching |
| Record count (1M+) | Postgres table size, index bloat | Partitioning, denormalized read models, archival |
| Lead grid reads | Joins for list views | Denormalized scores/opps on `leads`; covering indexes |
| Agent throughput | Claude rate limits + cost | Model routing (Sonnet bulk), batching, prompt caching, budget guard |
| Concurrent orgs | Connection limits | PgBouncer pooling, stateless web/worker, horizontal scale |
| Realtime fan-out | Channel volume | Scoped channels per org/view; throttle high-frequency updates |

## 2. Data Tier Scaling

- **Partitioning** (range by month) for high-growth tables once > ~10M rows:
  `activities`, `connector_logs`, `agent_runs`, `emails`, `apify_runs`.
- **Denormalization** of hot fields onto `leads` keeps the most-hit query (the
  results/CRM grid) index-only — no joins to `lead_scores`/`website_audits`.
- **Indexes:** all tenant queries lead with `organization_id`; trigram for search;
  ivfflat for vector retrieval. Periodic `REINDEX`/autovacuum tuning.
- **Connection pooling** via Supabase/PgBouncer (transaction mode) — web & worker
  share a pool budget; workers cap concurrency.
- **Archival:** stale leads (no activity > N months) moved to cold partitions /
  archive tables; dashboards query hot set only.
- **Read replicas** (Supabase) for heavy analytics/dashboard aggregation in Phase 3.

## 3. Compute Tier Scaling

- **Web (Vercel):** serverless, auto-scales; no heavy work inline (everything is a
  job). Edge caching for static/marketing.
- **Workers:** horizontally scaled stateless instances; pg-boss row locks prevent
  double-processing. Scale N by queue depth.
- **Per-tier fair-share** scheduling ensures Tier A latency stays low while D still
  progresses (no starvation).
- **Phase 3 broker upgrade:** if Postgres-queue contention appears, move hot
  queues (enrich/scoring) to BullMQ/Redis or SQS behind the same `JobQueue`
  interface — zero handler changes.

## 4. Cost Scaling (first-class concern)

- `usage_ledger` + `organizations.budget_caps` enforce per-org Apify/Claude spend;
  jobs pause at cap.
- **Model routing** + **prompt caching** + **batch API** (for non-urgent agent
  runs like daily reports) cut Claude cost materially.
- **Actor cost estimates** (`apify_actors.cost_per_1k_cents`) feed pre-run budget
  checks and dashboard cost forecasting.
- Dedup before enrichment avoids paying to research duplicates.

## 5. Throughput Targets & Capacity Math

- Goal: ≥ 10k leads/day/org through the full pipeline.
- Pipeline = 6 job stages/lead. At 10k leads → 60k jobs/day ≈ 0.7 jobs/sec/org
  steady; bursty. Worker pool sized so p95 queue wait < 2 min for Tier A.
- Apify runs batched (one actor run yields many items) → discovery is not
  per-lead, keeping external-call count sub-linear to lead count.

## 6. Multi-Tenancy at Scale

- Shared schema + RLS scales to thousands of orgs on one cluster.
- **Noisy-neighbor control:** per-org rate limits + budget caps + fair-share
  queues prevent one org's bulk run from starving others.
- Largest tenants can later be sharded onto a dedicated Supabase project (the
  `organization_id`-everywhere design makes extraction mechanical).

## 7. Reliability & Availability

- Idempotent, retryable jobs + dead-letter queues → no data loss on transient
  failures.
- Graceful degradation: a down connector pauses only its dependent jobs; the rest
  of the platform stays up.
- Health checks + Sentry alerts + queue-depth alarms.
- Backups: Supabase PITR; migration safety via expand-contract pattern.

## 8. Performance Budgets

| Surface | Target |
|---------|--------|
| Dashboard p95 | < 1.5 s |
| Leads grid first page p95 | < 2 s (served from DB, not live scrape) |
| Lead detail p95 | < 1.5 s |
| Discovery start → first results | < 60 s (actor-dependent) |
| Score recompute | < 500 ms (pure compute) |

## 9. Scaling Roadmap (when to pull each lever)

| Trigger | Action |
|---------|--------|
| > 1M rows in a log table | Enable monthly partitioning + archival |
| Queue p95 wait > 2 min | Add worker instances; tune concurrency |
| Postgres queue contention | Move hot queues to Redis/SQS broker |
| Dashboard aggregation slow | Add read replica + materialized views |
| Single org > 20% of cluster load | Shard org to dedicated project |
| Claude spend > budget efficiency | Shift bulk agents to Batch API + Sonnet |
