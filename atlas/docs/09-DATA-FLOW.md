# 09 — Data Flow Diagrams

## 1. End-to-end Acquisition Engine (the master flow)

```
┌─────────────┐   user selects tiers A/B/C/D + filters + query
│  Discover   │──────────────────────────────────────────────┐
│  UI panel   │                                               │
└─────────────┘                                               ▼
                                              ┌────────────────────────────┐
                                              │ POST /v1/discover (202)     │
                                              │ create apify_run(queued)    │
                                              │ enqueue discover jobs       │
                                              └───────────────┬─────────────┘
                                  per (tier × source) routing │  priority = TIER_BASE+score
                                                              ▼
                          ┌───────────────── Actor Mgmt Layer ──────────────────┐
                          │ resolve (tier,source,country)→actor+input from       │
                          │ apify_actors; validate input                         │
                          └───────────────┬──────────────────────────────────────┘
                                          ▼
                                ┌───────────────────┐   runActor()
                                │  Apify Connector   │───────────────► APIFY CLOUD
                                └───────────────────┘                      │
                                          ▲   run-finished webhook         │
   /api/webhooks/apify  ◄──────────────────┴────────────────────────────────┘
            │ verify sig → apify_runs.succeeded → enqueue process_dataset
            ▼
  ┌──────────────────────┐  stream items   ┌──────────────┐  Zod per source  ┌──────────────┐
  │ Dataset Processing   │────────────────►│ Validation   │─────────────────►│ Deduplication │
  │ normalize→RawEntity  │                 │ quarantine   │  invalid→DLQ     │ entity resolve│
  └──────────────────────┘                 └──────────────┘                  └──────┬────────┘
                                                                                    ▼
                                                                    ┌────────────────────────┐
                                                                    │ upsert companies/contacts│
                                                                    │ (canonical, provenance)  │
                                                                    └───────────┬──────────────┘
                                                                                ▼
                                              ┌──────────────── enqueue per company ───────────┐
                                              ▼                                                 │
                                   ┌───────────────────┐  Lead Discovery Agent                 │
                                   │  classify (tier)  │  tier + quality score → leads          │
                                   └─────────┬─────────┘                                        │
                                             ▼                                                  │
                          ┌──────────────────────────────┐   Website Analysis Agent            │
                          │ audit  (Tier D → no-website   │   scores + detected_systems         │
                          │        bundle flag)           │                                     │
                          └───────────────┬───────────────┘                                     │
                                          ▼                                                      │
                          ┌──────────────────────────────┐   AI Opportunity Agent              │
                          │ detect_opportunities          │   opps + revenue impact             │
                          │ (Tier D opp#1 = website+AI)   │                                     │
                          └───────────────┬───────────────┘                                     │
                                          ▼                                                      │
                          ┌──────────────────────────────┐   Scoring Engine (tier-weighted)    │
                          │ score_lead                    │   overall/priority → denorm on leads │
                          └───────────────┬───────────────┘                                     │
                                          ▼                                                      │
                          ┌──────────────────────────────┐   Outreach Agent (per-tier assets)  │
                          │ generate_outreach             │   drafts → outreach_drafts          │
                          └───────────────┬───────────────┘                                     │
                                          ▼                                                      │
                          ┌──────────────────────────────┐                                      │
                          │ CRM: lead_found               │◄─────────────────────────────────────┘
                          │ Realtime push → dashboard/grid│
                          └──────────────────────────────┘
```

Each box is an idempotent job (see Queue Architecture). Realtime subscriptions
stream every state change to the UI.

## 2. Outreach send + reply tracking

```
user clicks Send (draft) ──► POST /v1/outreach-drafts/:id/send
   └─► outreach.send_email job ──► Gmail Connector.send()
          └─► emails(direction=outbound, status=sent) + activity(email_sent)
                 └─► lead.pipeline_stage: lead_found→contacted

Gmail push (reply) ──► /api/webhooks/gmail ──► ingest
   └─► emails(direction=inbound, replied_at) ──► lead: contacted→interested
          └─► dashboard "Replies" + competitor/high-intent widgets update
```

## 3. Scheduled saved search (campaign)

```
schedule.tick (cron 1m) ──► find saved_searches where next_run_at<=now & active
   └─► enqueue run_saved_search ──► fan out discover jobs (same master flow)
          └─► advance next_run_at by cadence (daily/weekly cron)
Example: "Dental AU Tier A" cron '0 7 * * 1' → every Monday 07:00 UTC+tz.
```

## 4. Market research / newsletter (non-lead-scoped)

```
reports cron ──► market_research job ──► Market Research Agent (Opus + WebSearch)
   └─► research_reports / trend_reports ──► dashboard "Industry Trends"
          └─► newsletter job ──► Newsletter Agent ──► content_library + export to Google Doc
```

## 5. Cost & budget control flow (cross-cutting)

```
any Claude/Apify call ──► BaseConnector.call()
   └─► usage_ledger += cost ; compare vs organizations.budget_caps
          ├─ < 80%  → proceed
          ├─ ≥ 80%  → proceed + alert
          └─ ≥ 100% → BudgetExceeded → pause job (delayed requeue) + notify admin
```

## 6. Data provenance (auditability)

Every derived record carries `source_refs` / `agent_run_id` / `apify_run_id`,
so any company, score, audit, or draft can be traced back to the exact actor run,
dataset item, and agent invocation that produced it.
