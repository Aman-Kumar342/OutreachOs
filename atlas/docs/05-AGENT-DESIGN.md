# 05 — Agent Design (9 Agents + Scoring Engine)

## 0. Agent Runtime Contract

Every agent is a pure-ish function with a uniform shape:

```ts
interface AgentContext {
  orgId: string;
  tier: Tier;                 // when lead-scoped
  lead?: LeadSnapshot;        // company + contact + prior artifacts
  icp?: TierICP;              // from ICP Agent, cached per org+tier
  knowledge?: RagChunk[];     // pgvector retrieval
  budget: BudgetGuard;        // aborts if org over cap
  log: (e: ConnectorLog) => void;
}

interface AgentResult<T> {
  data: T;                    // JSON-schema-validated structured output
  tokens: { in: number; out: number };
  costCents: number;
  model: string;
}
```

Rules:
- **Structured output enforced** via Claude tool-use with a JSON schema; on
  validation failure the runtime retries (max 2) then marks the run `partial`.
- **Model routing (multi-provider, LOCKED 2026-06-05):**
  Two providers, routed per agent by sensitivity and cost. PII-touching agents
  stay on Anthropic (Claude via Bedrock); non-PII bulk/reasoning agents use
  DeepSeek V4 for ~10–50× cost savings. Org admins can override per agent.

  | Agent | Default model | Provider | Why |
  |-------|---------------|----------|-----|
  | Market Research | DeepSeek V4 Pro | DeepSeek | Reasoning helps, no PII |
  | ICP | Claude Sonnet 4.6 | Bedrock | Org config quality matters |
  | Lead Discovery (classify) | DeepSeek V4 Flash | DeepSeek | High volume, simple |
  | Social Intel | Claude Sonnet 4.6 | Bedrock | Touches contact PII |
  | Website Analysis | DeepSeek V4 Pro | DeepSeek | Reasoning, public site data |
  | Competitor Intel | DeepSeek V4 Pro | DeepSeek | Public data only |
  | AI Opportunity | DeepSeek V4 Pro | DeepSeek | Reasoning over audit output |
  | Outreach | Claude Sonnet 4.6 | Bedrock | Writes to real people; quality + PII |
  | Newsletter | DeepSeek V4 Pro | DeepSeek | Public content, reasoning useful |

  Claude Opus reserved for premium tier / overrides. All routing pluggable via
  `packages/agents/runtime` model resolver.
- **Prompt caching:** org context + tier ICP + system prompt cached.
- **Every run** writes an `agent_runs` row (tokens/cost/latency/status).
- **Determinism aids:** low temperature for scoring/classification; schemas
  constrain output.

---

## Agent 1 — Market Research Agent

**Purpose:** Track AI / SaaS / startups / automation / industry trends and
surface opportunities.

- **Inputs:** org's target industries & tiers, recency window, optional web
  search results (via WebSearch tool / Apify news actors).
- **Outputs (schema):** `daily | weekly | opportunity` report → `research_reports`
  / `trend_reports`. Sections: signals[], emerging_tech[], industry_movements[],
  agency_angles[] (how the agency can sell against each trend).
- **Per-tier note:** opportunity reports tag which tier each trend best monetizes
  (e.g. "AI receptionist" → Tier A clinics; "newsletter automation" → Tier C).
- **Schedule:** daily + weekly via cron jobs.

---

## Agent 2 — ICP Agent

**Purpose:** Define the Ideal Customer Profile **per tier** and the scoring
weight rationale.

- **Outputs (schema), one per tier:**
  - `buyer_personas[]` (role, goals, day-in-life)
  - `pain_points[]`
  - `buying_triggers[]`
  - `objections[]` + rebuttals
  - `service_opportunities[]` (what the agency sells them)
  - `scoring_weights` (must match the locked per-tier weights below)
  - `qualification_rules` (hard gates: country, has_website expectations, size)
- **Stored:** as org-scoped config (jsonb in `organizations.settings.icp[tier]`)
  and embedded into pgvector for retrieval by other agents.
- **Cached** and injected into Lead Discovery, Scoring, and Outreach.

### Per-tier ICP weight distributions (LOCKED)

| Dimension | Tier A | Tier B | Tier C | Tier D |
|-----------|:------:|:------:|:------:|:------:|
| Budget Score | **30%** | 20% | 10% | 5% |
| Opportunity Score | 25% | **30%** | 30% | 30% |
| ICP Score | 20% | 25% | 20% | 20% |
| AI Readiness | 15% | 10% | 5% | 5% |
| Automation Potential | 10% | 15% | **35%** | **40%** |

---

## Agent 3 — Lead Discovery Agent

**Purpose:** Turn raw Apify dataset items into clean companies/contacts and
**auto-classify tier**.

- **Inputs:** normalized `RawEntity[]` from the Dataset Processing Layer.
- **Outputs (schema):** `companies[]`, `contacts[]`, each with:
  - `tier` (A/B/C/D) + `tier_rationale`
  - `lead_quality_score` (0–100, pre-deep-scoring heuristic)
  - extracted emails/websites/socials/decision-makers
- **Tier classification algorithm (deterministic core + agent assist):**

```
INPUT signals: employee_count, has_website, entity_type, source, socials, revenue_hints

RULE 1 (D): has_website == false  →  Tier D            (highest precedence)
RULE 2 (C): employee_count == 1 OR entity_type in
            {creator, youtuber, newsletter, course_creator, solo_coach}
            AND has_website == true → Tier C
RULE 3 (A): employee_count in [5,200]
            OR entity_type in {clinic, law_firm, roofing, hvac, real_estate,
                               marketing_agency, medical} → Tier A
RULE 4 (B): employee_count in [1,20] (and not matched above) → Tier B
FALLBACK : agent infers tier from name/industry/socials when counts missing,
           returns confidence; low confidence → Tier B default + flag for review.
```

Deterministic rules live in `packages/core/tiering`; the agent only resolves
ambiguous/missing-data cases. **No tier is ever excluded.**

---

## Agent 4 — Social Intelligence Agent

**Purpose:** Profile founders/prospects and detect buying signals.

- **Inputs:** social handles from companies/contacts; Apify social actor data.
- **Outputs (schema) → `social_profiles`:** founder_profile, prospect_profile,
  content_intel (themes, cadence, tone), `buying_signals[]` (hiring, funding,
  "we're overwhelmed" posts, new launches, complaints about manual work).
- **Tier emphasis:** Tier C relies heavily on this (the social footprint *is* the
  business); Tier A/B use it to find decision-makers and personalization hooks.

---

## Agent 5 — Website Analysis Agent

**Purpose:** Score the prospect's web presence and detect system gaps.

- **Inputs:** website URL (crawl via Apify website-content-crawler / Cheerio
  fetch), screenshots optional.
- **Outputs (schema) → `website_audits`:**
  - `health_score, seo_score, conversion_score, mobile_score, ai_opportunity_score`
  - `detected_systems`: {chatbot, booking, crm, lead_capture, live_chat,
    analytics, payment} → booleans + evidence
  - `findings`: design/UX/SEO/mobile detail
  - `opportunities[]`: gap + revenue-impact estimate
- **Tier D special path:** if `has_website == false`, skip crawl, emit
  `has_website=false`, and set opportunity #1 = **"Build website + AI chatbot
  bundle"** with bundle pricing estimate. Scores default to a low baseline that
  *maximizes* automation potential (huge greenfield opportunity).

---

## Agent 6 — Competitor Intelligence Agent

**Purpose:** Analyze the prospect's competitors → arm the agency's pitch.

- **Inputs:** prospect industry + geo; competitor discovery via Apify
  search/maps; their sites.
- **Outputs (schema) → `competitors`:** services, offers, pricing, content,
  landing pages, **SWOT**, competitor report, **market gap report**.
- **Use:** feeds Outreach ("your competitor X already has an AI booking flow").

---

## Agent 7 — AI Opportunity Agent

**Purpose:** The core value-detection agent. Convert audit + signals into ranked
AI/automation opportunities with revenue impact.

- **Inputs:** website_audit.detected_systems, social buying_signals, tier, industry.
- **Detects:** missing AI chatbot, missing booking, missing CRM, missing lead
  capture, missing follow-up automation, manual processes.
- **Outputs (schema):** `opportunities[]` each with:
  - `type, title, description, evidence`
  - `revenue_impact_cents` (est. monthly), `effort`, `confidence`
  - `tier_fit`, `recommended_service` (what the agency sells)
- **Tier D rule (enforced):** opportunity #1 is **always** "Build website + AI
  chatbot bundle." Other gaps follow.
- Feeds `leads.top_opportunities`, `leads.ai_opportunity_score`,
  `leads.est_monthly_value_cents`, and the Scoring Engine.

---

## Agent 8 — Outreach Agent (per-tier generation)

**Purpose:** Generate tier-appropriate outreach assets → `outreach_drafts`.

| Tier | Generated assets |
|------|------------------|
| **A** | Full website-audit email · detailed AI-opportunity breakdown · revenue-impact estimates · LinkedIn message referencing a specific pain point · 3-touch follow-up sequence · Loom script outline · sales proposal template |
| **B** | Focused pain-point email (≤2 opportunities) · LinkedIn connection message · 2-touch follow-up |
| **C** | Short conversational email (1 hook) · Twitter/Instagram DM variant · 1 follow-up |
| **D** | "You need a website + AI" pitch email · simple 1-page opportunity summary · 2-touch follow-up |

- **Inputs:** lead snapshot, audit, opportunities, competitor intel, ICP
  (personas/pain/objections), org voice/brand settings.
- **Personalization:** must reference at least one concrete, verifiable detail
  (a detected gap, a recent post, a competitor) — enforced by a self-check field
  in the schema (`personalization_evidence`), rejected if empty.
- **Compliance:** includes unsubscribe affordance for email; respects
  suppression list (see Security/PRD).

---

## Agent 9 — Newsletter Agent

**Purpose:** Produce daily/weekly newsletters and industry reports for the
agency's own audience/nurture.

- **Inputs:** market research + trend reports + content_library.
- **Outputs (schema) → `content_library` + `research_reports(kind=industry)`:**
  daily newsletter, weekly newsletter, industry report. Exportable to Google Docs.

---

## Scoring Engine (`packages/core/scoring`)

Pure, deterministic given agent-produced dimension scores. Lives outside agents
so it's unit-testable and auditable.

### Dimensions (each 0–100, produced by upstream agents)

| Dimension | Source |
|-----------|--------|
| ICP Score | ICP fit vs. tier qualification rules (ICP Agent rules + Lead Discovery) |
| Opportunity Score | AI Opportunity Agent (count × impact × confidence) |
| Budget Score | tier budget band + employee count + industry + signals |
| AI Readiness Score | website_audit.detected_systems (more existing systems = more ready) |
| Automation Potential Score | count of manual processes / missing systems (inverse of readiness) |

### Composite (tier-weighted)

```ts
overall = Σ (dimension_i × weight_i[tier])   // weights from the LOCKED table
```

### Priority Score

Priority blends overall with urgency/recency and reachability so the queue and
dashboard surface the *most actionable* leads first:

```ts
priority = 0.6 * overall
         + 0.2 * recencyBoost(buying_signals)      // fresh signals rank higher
         + 0.2 * reachability(has_email, decision_maker_found)
```

### Output

- Writes a `lead_scores` snapshot (with `weights` + per-dimension `rationale`).
- Denormalizes `overall_score`, `ai_opportunity_score`, `budget_score`,
  `priority_score`, `est_monthly_value_cents`, `top_opportunities` onto `leads`.
- **Color pills (UI):** green ≥ 80, amber 65–79, red < 65 (overall score).

### Worked example (Tier A clinic)

```
dimensions: budget=85, opportunity=78, icp=90, ai_readiness=40, automation=70
weights[A]: budget .30, opportunity .25, icp .20, ai_readiness .15, automation .10
overall = 85*.30 + 78*.25 + 90*.20 + 40*.15 + 70*.10
        = 25.5 + 19.5 + 18 + 6 + 7 = 76.0  → amber pill
```

### Worked example (Tier D restaurant, no website)

```
dimensions: budget=40, opportunity=88, icp=75, ai_readiness=10, automation=95
weights[D]: automation .40, opportunity .30, icp .20, budget .05, ai_readiness .05
overall = 95*.40 + 88*.30 + 75*.20 + 40*.05 + 10*.05
        = 38 + 26.4 + 15 + 2 + 0.5 = 81.9  → green pill
```

This is the desired behavior: Tier D greenfield leads can rank highly because
automation potential dominates their weighting — the system never buries small
tiers.
