# ATLAS — AI Agency Operating System

> **Status:** Architecture / Pre-implementation
> **Owner:** Founding team
> **Last updated:** 2026-06-05

ATLAS is an autonomous business-development operating system for AI automation
agencies. It continuously **discovers → researches → qualifies → prioritizes →
converts** prospects into clients, combining the capabilities of Clay, Apollo,
HubSpot, Instantly, SEMRush, SimilarWeb, and Claude Research into a single
multi-tenant SaaS product.

---

## Document Index (read in order)

| # | Document | Purpose |
|---|----------|---------|
| 00 | [Overview](00-OVERVIEW.md) | This file — orientation & glossary |
| 01 | [Product Requirements (PRD)](01-PRD.md) | What we build, for whom, success metrics |
| 02 | [System Architecture](02-SYSTEM-ARCHITECTURE.md) | High-level system, components, boundaries |
| 03 | [Folder Structure](03-FOLDER-STRUCTURE.md) | Monorepo layout |
| 04 | [Database Design](04-DATABASE-DESIGN.md) | Full PostgreSQL schema, RLS, indexes |
| 05 | [Agent Design](05-AGENT-DESIGN.md) | 9 agents, per-tier logic, prompts, scoring |
| 06 | [Connector Design](06-CONNECTOR-DESIGN.md) | Apify, Apollo, Gmail, Google, Claude, Supabase |
| 07 | [API Design](07-API-DESIGN.md) | REST + RPC surface, contracts, auth |
| 08 | [Queue Architecture](08-QUEUE-ARCHITECTURE.md) | Jobs, workers, per-tier prioritization |
| 09 | [Data Flow Diagrams](09-DATA-FLOW.md) | End-to-end pipelines |
| 10 | [UI Wireframes](10-UI-WIREFRAMES.md) | Screens, components, tier selector |
| 11 | [Security Architecture](11-SECURITY-ARCHITECTURE.md) | Multi-tenancy, secrets, compliance |
| 12 | [Scalability Plan](12-SCALABILITY-PLAN.md) | 1M+ records, 100k+ leads, scaling levers |
| 13 | [90-Day Roadmap](13-ROADMAP.md) | Phased delivery plan |

---

## The Tier System (cross-cutting concept)

Every prospect is auto-classified into exactly one tier. Tiers drive
**scoring weights**, **outreach templates**, **data sources**, and **queue
priority**.

| Tier | Segment | Employees | Budget/mo | Primary sources |
|------|---------|-----------|-----------|-----------------|
| **A** | Established businesses | 5–200 | $1k–$10k+ | Google Maps, Apollo, LinkedIn, Crunchbase |
| **B** | Small businesses | 1–20 | $500–$3k | Google Maps, Apollo, LinkedIn |
| **C** | Solopreneurs | 1 | $200–$1k | Twitter/X, Instagram, YouTube, Product Hunt |
| **D** | No-website businesses | n/a | $500–$3k (website+automation bundle) | Google Maps, FB pages, directories |

**Invariant:** the system never excludes smaller tiers. Tier D's headline
opportunity is always "Build website + AI chatbot bundle."

---

## Core Principles

1. **Agent-oriented.** Nine specialized Claude-powered agents do the cognitive
   work; deterministic services do orchestration, persistence, and I/O.
2. **Tier-aware everywhere.** Tier is a first-class field on companies, leads,
   scores, campaigns, queues, and UI controls.
3. **Multi-tenant by default.** Every row is scoped to an `organization_id`,
   enforced by PostgreSQL Row-Level Security.
4. **Queue-first.** All heavy work (discovery, enrichment, scoring, outreach)
   runs through durable, prioritized job queues — never inline in request paths.
5. **Idempotent & resumable.** Apify runs, agent runs, and jobs are tracked with
   stable keys so retries never duplicate data.
6. **Observable.** Every external call and agent run is logged with cost,
   latency, tokens, and outcome.

---

## Tech Stack (locked)

- **Frontend:** Next.js 15 (App Router), TypeScript, Tailwind, shadcn/ui, Framer Motion
- **Backend:** Supabase (Postgres + Auth + Storage + Realtime + Edge Functions)
- **AI:** Claude API (Opus for reasoning-heavy agents, Sonnet for high-volume)
- **Data acquisition:** Apify (actors + datasets + webhooks)
- **Queue/Workers:** pg-boss on Supabase Postgres (Phase 1) → upgradeable to a
  dedicated worker tier (Phase 3)
- **Deployment:** Vercel (web) + Supabase (data) + a worker host (Railway/Fly)
- **Monitoring:** Sentry (errors), structured logs, internal cost ledger

---

## Glossary

- **Prospect / Lead** — a company or person we may sell to. "Lead" = a tracked
  record in CRM; "prospect" = the broader pool.
- **Tier** — A/B/C/D classification (see above).
- **ICP** — Ideal Customer Profile, defined per tier by the ICP Agent.
- **Opportunity** — a detected gap (no chatbot, no booking, etc.) with a
  revenue-impact estimate.
- **Audit** — generated report of a prospect's website/business gaps.
- **Actor** — an Apify scraper program.
- **Run** — a single execution of an actor or agent.
- **Campaign** — a saved search + tier + filter combo, optionally scheduled.
