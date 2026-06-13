# 01 — Product Requirements Document (PRD)

## 1. Vision

Give every AI automation agency an autonomous "growth team in a box" that finds,
researches, qualifies, and converts prospects 24/7 — across all four prospect
tiers and seven target markets — with measurably less manual work than the
Clay + Apollo + HubSpot + Instantly stack it replaces.

## 2. Problem

Agencies lose deals because outbound is fragmented and manual:

- Discovery, enrichment, audits, and outreach live in 5–7 disconnected tools.
- Smaller prospects (solopreneurs, no-website businesses) are ignored because
  manual research doesn't scale down to them — yet they convert fast and cheap.
- Audits and personalized outreach are slow to produce, so volume stays low.
- No single source of truth ties research → score → outreach → pipeline.

## 3. Target Users (personas)

| Persona | Role | Primary jobs-to-be-done |
|---------|------|-------------------------|
| **Agency Founder** (Maya) | Owns the agency | See pipeline value by tier; trust the priority ranking; close. |
| **SDR / Growth operator** (Dev) | Runs outbound | Launch tier-targeted campaigns; send/track outreach; book meetings. |
| **Analyst** (Sam) | Research | Read audits & intelligence reports; refine ICP. |
| **Admin** (Org owner) | Ops | Manage users, connectors, billing, data governance. |

## 4. Goals & Non-Goals

**Goals**
- One platform: discovery → research → qualification → scoring → outreach → CRM.
- Full coverage of Tiers A–D with tier-specific scoring and outreach.
- Apify as the primary, pluggable data acquisition layer (100+ actors).
- Autonomous operation via scheduled saved searches and agent runs.
- Multi-tenant SaaS with strict data isolation.

**Non-Goals (v1)**
- Email *sending* infrastructure at scale (we generate + send via Gmail/connected
  inbox; dedicated cold-email IP warmup is post-v1).
- Phone/SMS dialer.
- Full marketing-automation (landing pages, forms hosting).
- White-label reseller tier (planned post-launch).

## 5. Functional Requirements

### FR-1 Prospect Discovery
- Tier selector (A/B/C/D, multi-select, min one) drives Apify actor selection.
- Quick filters: country (US/CA/AU/UK + secondary), AI-gap flags, min score.
- Free-text search (name/city/keyword/industry).
- Results grid with tier badge, scores (color pills), top opportunities, source.
- Saved searches → named campaigns → schedulable (daily/weekly cron).

### FR-2 Auto Tier Classification
- Every discovered entity classified into A/B/C/D using employee count, presence
  of website, entity type, and signals. Stored on `companies.tier` & `leads.tier`.

### FR-3 Research & Intelligence
- Market Research, Social Intelligence, Competitor Intelligence agents produce
  reports stored and surfaced in CRM and dashboard.

### FR-4 Website & AI-Opportunity Analysis
- Website Analysis Agent scores health/SEO/conversion/AI-opportunity.
- Tier D: detect no-website and flag "website + automation bundle."
- AI Opportunity Agent detects missing chatbot/booking/CRM/lead-capture/follow-up
  with revenue-impact estimates.

### FR-5 Scoring
- 5 dimensions + Priority + Overall (0–100), tier-weighted (see Agent Design).

### FR-6 Outreach Generation
- Per-tier templates (A: full audit + sequences; D: website+AI pitch).
- Stored as drafts; sendable via Gmail connector; tracked in CRM.

### FR-7 CRM
- Pipeline: Lead Found → Qualified → Contacted → Interested → Meeting Booked →
  Proposal Sent → Won → Lost.
- Filterable by tier; per-tier metrics (count + revenue potential).

### FR-8 Dashboard
- New leads by tier, high-intent, opportunities, AI opportunities, competitor
  alerts, emails/replies/meetings, revenue pipeline by tier, trends, active
  saved searches.

### FR-9 Connectors
- Apify, Apollo, Gmail, Google Sheets/Docs/Drive, Claude, Supabase — each with
  auth, retry, logging, error handling, monitoring.

### FR-10 Admin & Multi-tenancy
- Orgs, users, roles (owner/admin/member/viewer), per-org connector credentials,
  usage & cost ledger.

## 6. Non-Functional Requirements

| Category | Requirement |
|----------|-------------|
| **Scale** | 1M+ records, 100k+ leads, 100+ actors per org, multi-tenant. |
| **Performance** | Dashboard p95 < 1.5s; search results first page < 2s (cached/served from DB, not live scrape). |
| **Throughput** | Discovery pipeline processes ≥ 10k leads/day/org via queues. |
| **Availability** | 99.9% for app; graceful degradation when a connector is down. |
| **Security** | RLS tenant isolation; encrypted secrets; SOC2-ready audit logs. |
| **Cost control** | Per-org budget caps on Apify + Claude spend; cost ledger. |
| **Compliance** | GDPR/CCPA data handling; per-region data notes; suppression lists; CAN-SPAM-compliant outreach. |
| **Observability** | Sentry + structured logs + per-run cost/latency/tokens. |

## 7. Success Metrics (North Star + supporting)

- **North Star:** Qualified meetings booked per org per week.
- Leads discovered → qualified conversion rate (per tier).
- Outreach reply rate (per tier).
- Time-to-first-audit per lead (target < 5 min after discovery).
- Cost per qualified lead (Apify + Claude $).
- Weekly active orgs / seats; retention.

## 8. Pricing Hypothesis (informs limits, not v1 billing build)

| Plan | Target | Monthly leads | Actors | Seats | Price (hyp.) |
|------|--------|---------------|--------|-------|--------------|
| Starter | Solo agency | 2,000 | 10 | 2 | $99 |
| Growth | Small agency | 20,000 | 40 | 10 | $399 |
| Scale | Established | 100,000 | 100+ | 25 | $1,200 |

Apify + Claude costs are pass-through metered above plan allowances.

## 9. Key Assumptions & Open Questions

- **A1:** Users bring their own Apify + Claude keys initially (BYO), with managed
  keys as an upgrade. → affects Connector Design.
- **A2:** Email sending in v1 = user's connected Gmail (rate-limited), not a
  cold-email pool. → affects Outreach scope.
- **OQ1:** Do we need per-region data residency (EU data in EU) at launch, or is
  region tagging sufficient? (Assumed: tagging in v1.)
- **OQ2:** Is billing/metering in v1 or v1.1? (Assumed: usage ledger in v1,
  Stripe billing in v1.1.)

> These are flagged for your approval before implementation.
