# 13 — 90-Day Development Roadmap

Phased, ship-something-usable-early plan. Each phase ends with a demoable
milestone and passing CI. Build order respects dependencies: foundation →
discovery → intelligence → outreach → CRM → polish/scale.

## Guiding principles
- Vertical slices over horizontal layers — get one tier (A) flowing end-to-end
  first, then generalize to B/C/D.
- Everything async from day one (queues), so scale isn't a rewrite.
- Ship behind feature flags; instrument cost/observability early.

---

## Phase 0 — Foundations (Days 1–10)
**Goal:** repo, infra, auth, schema, CI — nothing user-facing yet but everything
buildable.

- Monorepo (Turborepo/pnpm), `packages/{db,core,types,config,ui,queue}` scaffolds.
- Supabase project; Drizzle schema for **all** tables (Doc 04) + RLS policies.
- Extensions (pgcrypto, citext, pg_trgm, vector); migrations + seed (actor
  registry, ICP defaults, demo org).
- Supabase Auth + org/membership + RLS isolation tests.
- `BaseConnector` + `JobQueue` (pg-boss) skeletons; Sentry; env validation.
- CI: typecheck, lint, unit, migration-check; Vercel + worker deploy pipelines.

**Milestone:** signup → create org → empty authenticated app shell; RLS proven by
test (org A cannot read org B).

---

## Phase 1 — Discovery Engine, Tier A (Days 11–25)
**Goal:** discover and classify real Tier A leads via Apify.

- Apify connector + 7 sub-layers (client, registry, scheduler stub, dataset,
  validate, dedup, monitor).
- Actor registry seeded for Google Maps + Apollo (Tier A/B).
- Discovery jobs: `discover` → `process_dataset` → `validate` → `dedup` →
  `classify` (Lead Discovery Agent) → companies/contacts/leads.
- Tier classification (`core/tiering`) deterministic rules + agent fallback.
- **Discover UI:** tier selector + quick filters + search bar + live results grid.
- Realtime streaming of results.

**Milestone:** select Tier A + US + "dental" → real leads appear in the grid with
tier badges, classified and deduped.

---

## Phase 2 — Intelligence & Scoring (Days 26–42)
**Goal:** every lead gets an audit, opportunities, and a tier-weighted score.

- Website Analysis Agent (+ Tier D no-website path) → `website_audits`.
- AI Opportunity Agent → `opportunities` + revenue impact (Tier D opp#1 rule).
- Scoring engine (`core/scoring`) — all 5 dimensions + priority + overall,
  per-tier weights; denormalize onto `leads`; color pills.
- Social Intelligence Agent (buying signals) — basic.
- Lead Detail page: scores, audit, opportunities tabs; export audit to Google Doc.
- ICP Agent generating per-tier personas/pains/triggers/objections/weights.

**Milestone:** open a lead → see audit + ranked AI opportunities + a correct
tier-weighted overall score with rationale.

---

## Phase 3 — Outreach + CRM (Days 43–60)
**Goal:** convert intelligence into action.

- Outreach Agent — **per-tier** asset generation (A: full suite … D: website+AI
  pitch) → `outreach_drafts`.
- Gmail connector — send + reply tracking (webhook) → `emails`, stage transitions.
- CRM pipeline board (drag-drop stages), filter by tier, per-tier metrics.
- Tasks, notes, meetings, activities timeline.
- Outreach screen (drafts/sequences/sent/replies).

**Milestone:** generate tier-appropriate outreach for a lead, send via Gmail,
see the reply land and the lead advance to "Interested" automatically.

---

## Phase 4 — Tiers B/C/D + Campaigns + Reports (Days 61–75)
**Goal:** full tier coverage, autonomy, and market intelligence.

- Extend discovery sources: Tier C (Twitter/X, Instagram, YouTube, Product Hunt,
  newsletters, course platforms); Tier D (Maps no-website, FB pages, directories).
- Saved searches → scheduling layer (cron tick) → scheduled campaigns
  ("Dental AU Tier A" weekly).
- Market Research + Newsletter + Competitor Intelligence agents → reports +
  trend reports + dashboard "Industry Trends" / "Competitor Alerts".
- Dashboard fully wired (all widgets, by-tier breakdowns, revenue pipeline).

**Milestone:** all four tiers discoverable; a scheduled campaign runs autonomously
overnight and populates the dashboard the next morning.

---

## Phase 5 — Hardening, Scale & Launch Prep (Days 76–90)
**Goal:** production-grade SaaS.

- Budget caps + usage ledger enforcement + cost dashboard (Settings → Usage).
- Connector management UI (status/test/reauth) for all connectors.
- Security pass: RLS audit, secret encryption (KMS), webhook signatures, SSRF
  guard, suppression list + unsubscribe compliance.
- Performance: indexes/partitioning checks, load test (1M-row seed, 100k leads),
  queue tuning + per-tier fair-share verification.
- Command palette + global search + saved views + CSV/Sheets exports + dark/light
  polish + Framer motion pass.
- Observability: dashboards for queue depth, agent cost, error rates; alerts.
- Docs, onboarding flow, BYO-key setup wizard.

**Milestone:** a new org self-onboards, connects keys, runs multi-tier campaigns
at volume within budget caps — production launch candidate.

---

## Cross-cutting workstreams (continuous)
- **Testing:** unit (core/scoring/tiering/dedup), integration (connectors w/
  mocks), e2e (Playwright) for critical flows, RLS isolation tests.
- **Agent quality:** prompt versioning, eval harness for classification/scoring
  accuracy, golden datasets per tier.
- **Cost telemetry:** track $/qualified-lead from Phase 1 onward.
- **Docs:** keep `docs/` in sync as the source of truth.

## Post-90-day backlog (v1.1+)
Stripe billing + metering · managed API keys · cold-email sending pool + warmup ·
white-label · read replicas + materialized views · broker upgrade for hot queues ·
data residency (EU) · mobile app · Zapier/n8n public connectors.

---

## Dependency graph (phase order rationale)
```
P0 foundation ─► P1 discovery ─► P2 intelligence+scoring ─► P3 outreach+CRM
                                          │
                                          └─► P4 tiers B/C/D + campaigns + reports ─► P5 scale+launch
```
Discovery must exist before intelligence; intelligence before scoring; scoring
before outreach prioritization; the Tier A vertical slice de-risks B/C/D.
