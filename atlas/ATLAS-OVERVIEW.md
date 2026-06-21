# ATLAS — AI Agency Operating System

> A complete, self-contained description of the application: what it does, how it's built, every
> feature, the data model, the AI agents, and the end-to-end automation pipeline. Written so another
> AI system (or developer) can understand the full context without seeing the code.

---

## 1. What ATLAS is

ATLAS is a **production-grade, multi-tenant SaaS** that autonomously **discovers, researches, qualifies,
scores, enriches, and converts B2B prospects** for an AI-automation agency. The agency sells services
like AI chatbots, online booking automation, lead-capture/CRM systems, and website rebuilds. ATLAS runs
the entire top-of-funnel: it finds companies, judges whether they need the agency's services, builds a
personalized pitch (including *what asset to build to win them*), and runs an automated, reply-aware
email outreach sequence — handing off to a human the moment a prospect replies positively.

**Core product philosophy (the most important design principle):**
ATLAS does **not** look for companies that *claim* to need AI. It finds companies in a target segment,
then **judges each one itself** — gathering information (their website, gaps, tech stack, size), deciding
where they're weak, what the agency could sell them, and how strong a fit they are. Qualification is by
analysis, not by stated intent.

---

## 2. Tech stack & architecture

**Monorepo** (Turborepo + pnpm). Two apps + shared packages:

- **`apps/api`** — NestJS (CommonJS) backend: REST API, BullMQ workers, and LangGraph.js AI agents, all
  in one process. Dev runtime uses `@swc-node/register` + `tsconfig-paths` (NestJS needs
  `emitDecoratorMetadata`, which SWC/tsc emit). Runs on **http://localhost:4000** (`/docs` Swagger,
  `/health`).
- **`apps/web`** — Next.js 15 (App Router) frontend with Supabase SSR auth + Realtime. Run as a
  production build (`next build` + `next start`) on **http://localhost:3000** for stability.
- **Shared packages:** `@atlas/db` (Drizzle ORM schema, 28 tables), `@atlas/core` (pure tiering +
  scoring logic), `@atlas/connectors` (BaseConnector, Apify 7-layer client, Gmail client, AES-256-GCM
  credential crypto, CredentialStore), `@atlas/queue` (queue names, tier priority), `@atlas/config`,
  `@atlas/types`, `@atlas/ui` (TierBadge, ScorePill, TierSelector).

**Infrastructure:**
- **Postgres** via Supabase (region ap-southeast-1). Uses the Supabase **pooler** (transaction port 6543
  for runtime, session port 5432 for migrations) because the direct host is IPv6-only.
- **Redis** via Upstash (TLS, `rediss://`) for BullMQ queues.
- **AI** via **NVIDIA NIM** (OpenAI-compatible API at `integrate.api.nvidia.com/v1`), which hosts the
  **DeepSeek V4** models (`deepseek-ai/deepseek-v4-flash` everywhere for speed). LangChain `ChatOpenAI`
  points at the NVIDIA base URL. (DeepSeek-direct and AWS Bedrock/Claude are supported in code but
  disabled.)
- **Data discovery** via **Apify** actors (Google Maps scraper, Google web-search scraper, etc.).
- **Email** via the **Gmail API** (OAuth2).

---

## 3. Multi-tenancy, auth & security

- **Auth:** Supabase Auth (email/password). The Next.js app uses Supabase SSR cookies; the NestJS API
  validates the Supabase JWT on every request via a global `SupabaseJwtGuard` (with a `@Public()`
  escape hatch for things like the Gmail OAuth callback). A `@CurrentUser()` decorator resolves the
  user + their `orgId`.
- **Organizations:** every user belongs to an organization (`organization_members`, owner role). All
  data is **org-scoped** — a user only ever sees their own org's leads/contacts/etc. (tenant isolation).
  A user can have multiple orgs only by having multiple logins; there is no in-app org switcher.
- **Row-Level Security (RLS):** enabled on Postgres. A `SECURITY DEFINER` bootstrap function
  (`atlas_bootstrap_org`) handles first-org creation at signup. The API uses the service role and always
  filters by `organization_id`.
- **Credential encryption:** all third-party secrets (Apify token, NVIDIA key, Gmail OAuth tokens, etc.)
  are stored **AES-256-GCM encrypted** per-org in the `connector_credentials` table (wire format:
  `[IV 12][ciphertext][tag 16]`, master key from `ATLAS_ENC_KEY`). **No provider API keys live in
  `.env`** — they're entered in the UI (Settings → Connectors) and encrypted. (Only infra config —
  Supabase URL/keys, DB URL, Redis URL, the encryption key, and the Google OAuth *app* identity —
  lives in `.env`.)
- **DDoS / abuse protection:** global rate limiting via `@nestjs/throttler` (**200 requests/minute per
  IP**, returns 429), **helmet** security headers, `trust proxy` for correct client IPs, and a 1 MB
  request-body cap.

---

## 4. The end-to-end pipeline (what the product actually does)

```
DISCOVER  →  CLASSIFY (tier)  →  WEBSITE AUDIT  →  AI OPPORTUNITY (gaps + revenue)  →  SCORE
   →  CONTACT ENRICHMENT (email/phone/LinkedIn/socials)  →  ASSET SUGGESTION + DRAFT GENERATION
   →  [⏸ human approves step 1]  →  SEND  →  AUTO FOLLOW-UPS (stop on reply)
   →  REPLY DETECTION + SENTIMENT  →  positive ⇒ 🔥 HANDOFF (notify human) / negative ⇒ closed
```

Each lead carries two independent status fields the UI tracks live:
- **`analysis_status`**: `queued → analyzing → done` (or `failed`) — the website-audit pipeline.
- **`outreach_status`**: `preparing → enriching → drafts_ready → sequence_active → awaiting_reply →
  replied → needs_handoff → handed_off` (or `no_contact` / `prep_failed` / `closed_lost`).

---

## 5. Feature areas (pages) in detail

### 5.1 Business Profile (`/settings/business`)
Captures the **agency's own context**: services offered, ideal client, tier definitions, target
industries, geography, deal size, positioning, and case studies. Stored in
`organizations.settings.businessProfile` and injected as a context string into discovery, qualification,
and outreach prompts so everything is tailored to *this* agency's offer.

### 5.2 Discover (`/discover`)
Launches lead discovery. A search box plus three AI modes and a standard run:
- **✨ Enhance** (`/discover/analyze`) — AI intent analysis + keyword optimization of a raw query;
  suggests optimized Google-Maps queries, best tiers, market, and AI services to pitch.
- **🧠 Plan** (`/discover/plan`) — decomposes a complex natural-language request ("big companies + founders
  needing AI infrastructure") into multiple **targets**, each routed to the right source (apollo /
  google_maps / web_search / linkedin / twitter) with structured filters (titles, employee/revenue bands,
  intent keywords, buying signals). Each target is individually runnable.
- **🔬 Research** (`/discover/research`) — the **Prospect Research Agent**: turns a niche into ~12 wide
  web-search queries that surface *lists of named companies* in a segment, runs them via Apify
  web-search, then an AI synthesis step (chunked + parallel) **judges each company's fit** — outputting
  a `fitScore`, `gaps`, `howWeHelp`, `painPoint`, urgency, and an estimated `sizeBand`
  (enterprise/mid/smb → drives tier). This is the embodiment of the "judge fit, not stated intent"
  philosophy.
- **Run discovery** (standard) — tier + country + AI-gap filters + a query → Apify Google-Maps (or other
  source) scrape.
- **Live status panel** (always visible) — shows every discovery run (queued/scraping/done/failed) with
  per-run error messages, retry buttons (per-run + "retry all failed"), and a credit-exhaustion banner.

Discovery sources are Apify actors, resolved per tier/source from an **actor registry** (seeded). If a
paid actor (e.g., Apollo) is unavailable it **auto-falls-back to web search**. Apify credit exhaustion is
detected and surfaced clearly.

### 5.3 Leads (`/leads`)
The main grid of discovered companies as leads.
- **Grouped by the search query** that produced each lead (section headers with counts; newest search
  first; pre-feature/legacy leads sit under a collapsed "Ungrouped" group). Groups are
  collapsible/expandable.
- **Search box** — filter leads by company name or domain instantly (auto-expands groups to surface
  matches).
- **Tier filter** (A/B/C/D) + **sort** (overall / AI-opp / budget / newest).
- **Per-lead row:** tier badge, company, location, industry, employee count, overall score (ScorePill),
  AI-opportunity score, estimated monthly value, pipeline stage, and an **Analysis** status badge
  (Analyzed / Analyzing… / Queued / Failed) with a per-lead **Analyze** / **Retry** button.
- **Per-group actions:** "🔍 Analyze this search" (bulk website audit for the group) and "✉️ Prepare
  outreach" (enrich + draft for the analyzed leads in that group).
- **Live analysis status bar:** shows all currently-running analyses (analyzing/queued counts) across
  loaded leads with a progress bar (done/total for the current run) and a **Kill all analysis** button
  that halts every queued + in-progress audit at once.
- **Realtime:** new leads and status/score updates stream in via Supabase Realtime (INSERT + UPDATE) —
  no manual refresh.

### 5.4 Lead detail (`/leads/[id]`)
Tabs:
- **Overview** — scores (overall/AI-opp/budget/priority), estimated monthly value, top opportunities,
  and a **Contact details** panel: a "Find contact details" button runs the enrichment waterfall and
  shows the full dossier — name, title, all emails (each with valid/risky status + source), phone,
  clickable social profiles (LinkedIn/Twitter/Instagram/Facebook/YouTube), other people found, and which
  sources contributed.
- **Audit** — website analysis scores (health/SEO/conversion/mobile/AI-opp) + findings; "Run website
  analysis" if none.
- **Opportunities** — AI-detected opportunities with revenue impact, effort, confidence, recommended
  service; "Detect AI opportunities" trigger.
- **Outreach** — the lead's asset suggestion, the full email sequence **plan with send schedule**
  ("Step 1 — sends immediately; Step 2 — in 3 days; Step 3 — in 8 days"), each draft **inline-editable**
  (subject + body), a **Prepare / Re-prepare outreach** button, and **Approve & send**.
- **Activity** — timeline of all events (lead discovered, analyzed, scored, outreach prepared, email
  sent, follow-up sent, reply received, handed off, etc.).

### 5.5 CRM (`/crm`)
A drag-and-drop pipeline board across stages (lead found → qualified → contacted → interested → …), with
tier filtering and summary metrics.

### 5.6 Campaigns (`/campaigns`)
**Saved searches** with scheduling. A saved search stores tiers/countries/AI-gaps/query/filters and a
**cadence** (manual / daily / weekly). Daily/weekly auto-derive a cron; a BullMQ job scheduler fires the
**ScheduleProcessor**, which re-runs the discovery (or research, via `filters.mode`) automatically on
schedule. "Run now" is also supported.

### 5.7 Outreach (`/outreach`)
The outreach command center, with tabs:
- **🔥 Needs you (handoff)** — leads that replied **positively**: shows the reply text + AI sentiment +
  summary, with a **Mark handled** button. A count badge surfaces urgency.
- **Pipeline** — every lead with an outreach status, as **collapsible cards**. Header shows tier,
  company, contact email, status, and the asset hint; expanding reveals the **sequence plan** (each email
  step with its send schedule or live **Sent/Scheduled** badge + date), each draft **inline-editable**,
  the **asset suggestion**, and actions: **Approve & send**, **Retry** (for prep-failed/no-contact),
  **Stop** (halt an active sequence). A **search box** lets you find any analyzed lead by name and
  **Prepare outreach** for it ad hoc. A **Gmail-not-connected banner** + bulk "Approve & send all ready".
- **Sent** — outbound emails with status (sent/replied/bounced) + timestamps.
- **Replies** — inbound emails with **sentiment badges** (positive/negative/neutral/auto_reply) + AI
  summaries; a "Check for replies" button to poll Gmail on demand.

### 5.8 Reports (`/reports`)
AI-generated **Market Research** and **Newsletter** reports. Clicking "Run market research" enqueues the
agent, shows a "Generating…" status, polls for the result, and renders it cleanly (signals, emerging
tech, industry movements, agency angles, or newsletter sections) — with a light markdown renderer that
strips raw HTML. Filterable by kind.

### 5.9 Dashboard (`/dashboard`)
Live widgets: lead counts, pipeline metrics, recent activity, etc.

### 5.10 Settings → Connectors (`/settings`)
Connect/test/disconnect external services. Cards: **Apify**, **NVIDIA NIM (AI)**, **DeepSeek** (alt),
**Gmail**, Google Sheets, Google Drive. API-key connectors take a pasted key (encrypted on save) with a
**Test** button. **Gmail uses OAuth** — "Connect with Google" launches the consent flow; the callback
stores encrypted refresh/access tokens. Disconnect deactivates the credential.

---

## 6. AI agents (LangGraph.js, all on NVIDIA-hosted DeepSeek V4 flash)

Each agent is a LangGraph `StateGraph` run by an `AgentRunnerService` that tracks every run in
`agent_runs` (model, tokens, cost, latency, status) and enforces a per-org budget guard. A
`ModelResolverService` resolves the model + per-org NVIDIA key (async, with a 75s timeout + fail-fast).

1. **Website Analysis (Agent 5)** — **actually fetches the live site** (homepage + key pages), regex-detects
   chatbot/booking/CRM/lead-capture/analytics/payment scripts, platform (Shopify/WordPress/Wix…), mobile
   viewport, and copyright year (outdated signal), then feeds that real evidence to the LLM for scoring +
   findings. Detected systems come from the regex truth, not LLM guesses.
2. **AI Opportunity (Agent 7)** — turns detected gaps into ranked opportunities with monthly revenue
   impact, effort, confidence, tier fit, and recommended service.
3. **Outreach (Agent 8)** — picks the **asset to build** (`chatbot_demo`, `web_redesign_mockup`,
   `booking_automation_demo`, `lead_capture_funnel`, `crm_automation`, `ai_content_engine`,
   `proposal_deck`) from the real gaps, then writes a tier-appropriate, compact **email sequence + social
   touch** with personalization evidence.
4. **Prospect Research** — pain/segment search-query planning + fit-assessment synthesis (see Discover).
5. **Reply Classifier** — classifies inbound replies as positive / negative / neutral / auto_reply.
6. **Contact OSINT** — web-searches for a company's decision-maker + their public profiles and synthesizes
   a structured contact dossier (see enrichment).
7. **Market Research / Newsletter / ICP / Social Intel / Competitor Intel / Lead Discovery** — supporting
   intelligence + report agents.

The pipeline auto-chains them: discovery → **website audit → AI opportunity → score**, and (for
well-qualified leads, AI-opp ≥ 55) → **auto-prepare outreach** (enrich + asset + drafts).

---

## 7. Contact enrichment waterfall (C1–C5)

`EnrichmentService` aggregates contact intelligence from a **cost-ordered waterfall** of providers, dedups
+ confidence-ranks the results, and persists the best contact (with full provenance in `contacts.raw`):

- **C1 SiteExtract (free)** — crawls ~6 of the company's own pages for emails (`mailto:`/visible), phones
  (`tel:`), and social links.
- **C4 Pattern + MX (free)** — generates common email patterns from the decision-maker's name + domain
  and **MX-verifies** the domain (marks guesses "risky").
- **C2+C3 Web OSINT (free, uses Apify search credit)** — web-searches for the CEO/founder/leadership +
  their LinkedIn/Twitter/email, then NVIDIA synthesizes a decision-maker dossier (name, title, personal
  profiles, emails, phones).
- **C5 Paid providers (adapter slots, key-gated)** — **Hunter.io**, **Apollo.io**, **RocketReach**
  adapters; wired but inert until their API keys are added. They run last and only when the free layers
  didn't already produce a confident contact (valid email + named person).

Discovered names feed back so later providers can pattern/verify them. (A richer multi-contact dossier UI
is the remaining future enhancement, C6/C7.)

---

## 8. The outreach engine (review-first, then auto)

The agreed model: **the agent auto-enriches and auto-drafts, but a human approves the first send.** After
approval, follow-ups, reply detection, and handoff are fully automatic.

- **Drafts** are generated `pending`; the user reviews/edits subject+body and clicks **Approve & send**
  (per-lead or bulk). Approval requires a connected **Gmail** + a contact email (hard-errors otherwise).
- **Sequence engine** (`SequenceService` + `sequence` BullMQ queue, delayed jobs): on approval it sends
  **step 1** immediately via Gmail, then schedules each follow-up using a **3 / 5 / 7-day cadence**
  (cumulative: step 1 now, step 2 +3d, step 3 +8d). Before each follow-up it **checks for a reply** and
  **stops the sequence if one arrived**. Per-lead `outreach_sequence_state` tracks current step, total,
  next-send time, and the Gmail thread id.
- **Reply detection** (`ReplyPollService` + a 10-minute repeatable `reply_poll` job): for each org with
  Gmail connected, it reads tracked threads, finds new inbound messages (Gmail `INBOX` label, not
  `SENT`), dedups by message id, and classifies sentiment. **Auto-replies (OOO/bounce) are ignored** (the
  sequence keeps running). A real human reply **stops the sequence**.
- **Handoff (O5):** a **positive** reply → lead `needs_handoff`, pipeline → "interested", a high-priority
  **task** is created ("{Company} replied — take over"), and it appears in the **Needs you** queue.
  **Negative** → `closed_lost`. **Neutral** → `replied`.
- **Guardrails:** sends require Gmail; statuses are surfaced (Sent/Scheduled badges with dates); a manual
  "Check for replies" poll is available.

---

## 9. Background processing (BullMQ queues)

One `@Processor` per queue (sharing a queue drops jobs). Queues: `discovery`, `enrich`, `analysis`,
`opportunity`, `scoring`, `outreach`, `sequence`, `reply_poll`, `reports`, `schedule`, `maintenance`.
Worker options are tuned to minimize idle Redis commands (long block, infrequent stalled-job sweeps) so a
free Upstash tier lasts. BullMQ priority is `5000 - tierPriority(tier)` (lower number = higher priority,
so Tier A is processed first). Discovery polls Apify runs to completion (no public webhook in local dev).
An in-memory `AnalysisControlService` provides a per-org cancellation flag so "Kill all analysis" aborts
in-flight jobs' chains.

---

## 10. Data model (key tables, Drizzle/Postgres, 28 total)

- **identity:** `organizations`, `users`, `organization_members`.
- **companies / contacts:** `companies` (tier, name, domain, website, industry, employee count, geo,
  phone, socials, primary_source, dedup_key), `contacts` (name, title, email + email_status, phone,
  socials, raw enrichment provenance).
- **leads:** `leads` (tier, pipeline_stage, status, overall/ai_opportunity/budget/priority scores,
  est_monthly_value_cents, top_opportunities, `discovery_query`, `analysis_status` + completed_at,
  `outreach_status`, `suggested_asset`, primary_contact_id). `lead_scores` (per-snapshot dimension scores).
- **discovery:** `apify_actors` (registry), `apify_runs`, `apify_datasets`, `saved_searches` (campaigns).
- **intelligence:** `website_audits`, `competitors`, `social_profiles`, `content_library`.
- **outreach:** `outreach_campaigns` (templates + sequence), `outreach_drafts` (channel, step, subject,
  body, variant, status pending/approved/scheduled/sent/skipped, send_at, sent_at, evidence),
  `outreach_sequence_state`, `emails` (direction, provider_message_id, thread_id, sent/opened/replied
  timestamps, status, **sentiment + intent_summary** on inbound), `meetings`, `tasks`, `notes`,
  `activities` (unified timeline).
- **reports:** `research_reports`, `trend_reports`.
- **ops:** `connector_credentials` (encrypted), `connector_logs`, `usage_ledger`, `agent_runs`.

---

## 11. Scoring & tiering (`@atlas/core`, pure logic)

- **Tiering** classifies a company A/B/C/D from size/website signals (A = enterprise/established, D =
  no website → website+AI bundle opportunity). Research leads use the AI-estimated `sizeBand`.
- **Scoring** combines weighted dimensions — `icp`, `opportunity`, `budget`, `aiReadiness`,
  `automationPotential` — plus a priority signal (has email, decision-maker found, recent buying signal),
  producing an `overall` score + band. After a lead is audited, the opportunity score feeds real
  dimensions so the overall score is meaningful (not all-zeros).

---

## 12. Operational notes & constraints

- **AI provider:** NVIDIA NIM free tier is **slow and rate-limited** — every agent uses the `flash` model
  with small token caps and a 75s per-call timeout (fail-fast; BullMQ retries). Keys are per-org in the DB.
- **Apify:** free tier has limited monthly credit; when exhausted, discovery and the OSINT enrichment
  layer fail gracefully and the UI shows it. Site-crawl + pattern enrichment still work without Apify.
- **Gmail:** must be connected via OAuth per-org for sending + reply polling. The Google OAuth app must
  have the redirect URI registered, the consent screen set to **External + Testing**, and the sender
  added as a test user (Gmail send/read are restricted scopes).
- **Everything is org-scoped**; data never crosses organizations.
- **Status/visibility is a product rule:** every long-running feature surfaces live status (per-item
  badges + global progress bars + kill switches).

---

## 13. One-line summary for an AI consumer

> ATLAS is an org-scoped NestJS+BullMQ+LangGraph (NVIDIA/DeepSeek) backend with a Next.js frontend that
> automates B2B agency prospecting end-to-end: Apify-powered discovery → self-judged fit qualification →
> live website audit → AI opportunity/gap detection → multi-source contact enrichment → asset suggestion
> + personalized email sequence generation → review-first approval → automated Gmail follow-ups with
> reply-sentiment detection → positive-reply handoff to a human — with per-org encrypted connectors,
> RLS, rate limiting, and live status throughout.
