# 04 — Database Design (PostgreSQL / Supabase)

Authoritative schema. All tenant tables carry `organization_id` and are protected
by Row-Level Security. DDL below is the design spec (Drizzle migrations will mirror
it during implementation).

## 1. Conventions

- PK: `id uuid default gen_random_uuid()`.
- Timestamps: `created_at`, `updated_at timestamptz default now()` (trigger-managed).
- Soft delete where useful: `deleted_at timestamptz`.
- Money: integer cents (`bigint`) to avoid float errors.
- Enums via Postgres `CREATE TYPE`.
- JSONB for flexible/source-specific payloads, with validated subsets promoted to
  columns.

## 2. Enumerated Types

```sql
CREATE TYPE tier            AS ENUM ('A','B','C','D');
CREATE TYPE org_role        AS ENUM ('owner','admin','member','viewer');
CREATE TYPE pipeline_stage  AS ENUM (
  'lead_found','qualified','contacted','interested',
  'meeting_booked','proposal_sent','won','lost');
CREATE TYPE lead_status     AS ENUM ('active','snoozed','archived','suppressed');
CREATE TYPE data_source     AS ENUM (
  'google_maps','apollo','linkedin','crunchbase','directory',
  'twitter','instagram','youtube','product_hunt','newsletter',
  'course_platform','facebook','manual','import');
CREATE TYPE agent_kind      AS ENUM (
  'market_research','icp','lead_discovery','social_intel','website_analysis',
  'competitor_intel','ai_opportunity','outreach','newsletter');
CREATE TYPE run_status      AS ENUM ('queued','running','succeeded','failed','partial','canceled');
CREATE TYPE report_kind     AS ENUM ('daily','weekly','opportunity','competitor','market_gap','swot','industry');
CREATE TYPE outreach_channel AS ENUM ('email','linkedin','twitter','instagram','loom','proposal');
CREATE TYPE schedule_cadence AS ENUM ('manual','daily','weekly');
CREATE TYPE connector_kind  AS ENUM ('apify','apollo','gmail','google_sheets','google_docs','google_drive','claude','supabase');
```

## 3. Tenancy & Identity

```sql
-- Mirrors auth.users (Supabase). App-level profile + org membership.
CREATE TABLE users (
  id           uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email        citext UNIQUE NOT NULL,
  full_name    text,
  avatar_url   text,
  created_at   timestamptz DEFAULT now(),
  updated_at   timestamptz DEFAULT now()
);

CREATE TABLE organizations (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name         text NOT NULL,
  slug         citext UNIQUE NOT NULL,
  plan         text NOT NULL DEFAULT 'starter',
  settings     jsonb NOT NULL DEFAULT '{}',      -- theme, defaults, feature flags
  budget_caps  jsonb NOT NULL DEFAULT '{}',      -- {apify_cents, claude_cents} per month
  created_at   timestamptz DEFAULT now(),
  updated_at   timestamptz DEFAULT now(),
  deleted_at   timestamptz
);

CREATE TABLE organization_members (
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id         uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role            org_role NOT NULL DEFAULT 'member',
  created_at      timestamptz DEFAULT now(),
  PRIMARY KEY (organization_id, user_id)
);
CREATE INDEX idx_org_members_user ON organization_members(user_id);
```

## 4. Core CRM Entities

```sql
CREATE TABLE companies (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  tier            tier NOT NULL,                 -- auto-classified
  name            text NOT NULL,
  domain          citext,                        -- null for Tier D (no website)
  website_url     text,
  has_website     boolean NOT NULL DEFAULT true,
  industry        text,
  description     text,
  employee_count  int,
  employee_range  text,                          -- raw bucket from source
  country         text,                          -- ISO-2
  region          text,
  city            text,
  address         text,
  geo             jsonb,                          -- {lat,lng,place_id}
  phone           text,
  socials         jsonb NOT NULL DEFAULT '{}',    -- {linkedin,twitter,instagram,fb,youtube}
  primary_source  data_source NOT NULL,
  source_refs     jsonb NOT NULL DEFAULT '[]',    -- provenance: actor/run/dataset ids
  dedup_key       text,                           -- normalized name+geo or domain
  raw             jsonb NOT NULL DEFAULT '{}',    -- last raw payload
  created_at      timestamptz DEFAULT now(),
  updated_at      timestamptz DEFAULT now(),
  deleted_at      timestamptz
);
CREATE UNIQUE INDEX uq_companies_org_domain ON companies(organization_id, domain) WHERE domain IS NOT NULL;
CREATE UNIQUE INDEX uq_companies_org_dedup  ON companies(organization_id, dedup_key) WHERE dedup_key IS NOT NULL;
CREATE INDEX idx_companies_org_tier   ON companies(organization_id, tier);
CREATE INDEX idx_companies_org_country ON companies(organization_id, country);
CREATE INDEX idx_companies_name_trgm  ON companies USING gin (name gin_trgm_ops);

CREATE TABLE contacts (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  company_id      uuid REFERENCES companies(id) ON DELETE SET NULL,
  full_name       text,
  first_name      text,
  last_name       text,
  title           text,
  is_decision_maker boolean DEFAULT false,
  email           citext,
  email_status    text,                           -- valid|risky|invalid|unknown
  phone           text,
  socials         jsonb NOT NULL DEFAULT '{}',
  source          data_source,
  source_refs     jsonb NOT NULL DEFAULT '[]',
  raw             jsonb NOT NULL DEFAULT '{}',
  created_at      timestamptz DEFAULT now(),
  updated_at      timestamptz DEFAULT now()
);
CREATE UNIQUE INDEX uq_contacts_org_email ON contacts(organization_id, email) WHERE email IS NOT NULL;
CREATE INDEX idx_contacts_company ON contacts(company_id);

-- A lead is the tracked sales object (company + optional primary contact).
CREATE TABLE leads (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id   uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  company_id        uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  primary_contact_id uuid REFERENCES contacts(id) ON DELETE SET NULL,
  tier              tier NOT NULL,
  pipeline_stage    pipeline_stage NOT NULL DEFAULT 'lead_found',
  status            lead_status NOT NULL DEFAULT 'active',
  owner_user_id     uuid REFERENCES users(id) ON DELETE SET NULL,
  overall_score     numeric(5,2),                 -- denormalized from latest lead_scores
  ai_opportunity_score numeric(5,2),
  budget_score      numeric(5,2),
  priority_score    numeric(5,2),
  est_monthly_value_cents bigint,                 -- revenue potential estimate
  top_opportunities jsonb NOT NULL DEFAULT '[]',  -- denorm summary for grid
  discovered_via    uuid,                         -- saved_searches.id (nullable)
  last_activity_at  timestamptz,
  created_at        timestamptz DEFAULT now(),
  updated_at        timestamptz DEFAULT now(),
  deleted_at        timestamptz
);
CREATE UNIQUE INDEX uq_leads_org_company ON leads(organization_id, company_id);
CREATE INDEX idx_leads_org_stage_tier ON leads(organization_id, pipeline_stage, tier);
CREATE INDEX idx_leads_org_score      ON leads(organization_id, overall_score DESC);
CREATE INDEX idx_leads_owner          ON leads(owner_user_id);
```

## 5. Scoring

```sql
-- Versioned score snapshots; latest is denormalized onto leads.
CREATE TABLE lead_scores (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  lead_id         uuid NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  tier            tier NOT NULL,                  -- weights depend on tier
  icp_score              numeric(5,2) NOT NULL,
  opportunity_score      numeric(5,2) NOT NULL,
  budget_score           numeric(5,2) NOT NULL,
  ai_readiness_score     numeric(5,2) NOT NULL,
  automation_potential_score numeric(5,2) NOT NULL,
  priority_score         numeric(5,2) NOT NULL,
  overall_score          numeric(5,2) NOT NULL,   -- tier-weighted composite
  weights         jsonb NOT NULL,                 -- the exact weights applied
  rationale       jsonb NOT NULL DEFAULT '{}',    -- per-dimension explanation
  agent_run_id    uuid,
  created_at      timestamptz DEFAULT now()
);
CREATE INDEX idx_lead_scores_lead ON lead_scores(lead_id, created_at DESC);
```

## 6. Intelligence Artifacts

```sql
CREATE TABLE website_audits (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  company_id      uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  lead_id         uuid REFERENCES leads(id) ON DELETE CASCADE,
  has_website     boolean NOT NULL,
  health_score    numeric(5,2),
  seo_score       numeric(5,2),
  conversion_score numeric(5,2),
  ai_opportunity_score numeric(5,2),
  mobile_score    numeric(5,2),
  findings        jsonb NOT NULL DEFAULT '{}',    -- design/ux/seo/mobile details
  detected_systems jsonb NOT NULL DEFAULT '{}',   -- {chatbot,booking,crm,lead_capture,...}
  opportunities   jsonb NOT NULL DEFAULT '[]',    -- detected gaps + impact est.
  report_doc_url  text,                           -- Google Doc / storage link
  agent_run_id    uuid,
  created_at      timestamptz DEFAULT now()
);
CREATE INDEX idx_audits_company ON website_audits(company_id, created_at DESC);

CREATE TABLE competitors (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  company_id      uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE, -- the prospect
  name            text NOT NULL,
  domain          citext,
  services        jsonb DEFAULT '[]',
  offers          jsonb DEFAULT '[]',
  pricing         jsonb DEFAULT '{}',
  swot            jsonb DEFAULT '{}',
  market_gaps     jsonb DEFAULT '[]',
  agent_run_id    uuid,
  created_at      timestamptz DEFAULT now()
);
CREATE INDEX idx_competitors_company ON competitors(company_id);

CREATE TABLE social_profiles (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  company_id      uuid REFERENCES companies(id) ON DELETE CASCADE,
  contact_id      uuid REFERENCES contacts(id) ON DELETE CASCADE,
  platform        data_source NOT NULL,
  handle          text,
  url             text,
  followers       int,
  bio             text,
  content_intel   jsonb DEFAULT '{}',             -- themes, cadence, recent posts
  buying_signals  jsonb DEFAULT '[]',
  agent_run_id    uuid,
  created_at      timestamptz DEFAULT now()
);
CREATE INDEX idx_social_company ON social_profiles(company_id);
CREATE INDEX idx_social_contact ON social_profiles(contact_id);
```

## 7. Outreach, Communications & Activities

```sql
CREATE TABLE outreach_campaigns (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name            text NOT NULL,
  target_tiers    tier[] NOT NULL,                -- tier targeting
  channel         outreach_channel NOT NULL DEFAULT 'email',
  saved_search_id uuid,                           -- optional source of leads
  template        jsonb NOT NULL DEFAULT '{}',    -- per-tier template config
  sequence        jsonb NOT NULL DEFAULT '[]',    -- touches/steps
  status          text NOT NULL DEFAULT 'draft',
  created_by      uuid REFERENCES users(id),
  created_at      timestamptz DEFAULT now(),
  updated_at      timestamptz DEFAULT now()
);

-- Generated outreach assets (drafts) per lead+tier.
CREATE TABLE outreach_drafts (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  lead_id         uuid NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  campaign_id     uuid REFERENCES outreach_campaigns(id) ON DELETE SET NULL,
  tier            tier NOT NULL,
  channel         outreach_channel NOT NULL,
  step            int NOT NULL DEFAULT 1,         -- follow-up index
  subject         text,
  body            text,
  variant         text,                           -- e.g. 'loom_script','dm','proposal'
  agent_run_id    uuid,
  created_at      timestamptz DEFAULT now()
);
CREATE INDEX idx_drafts_lead ON outreach_drafts(lead_id);

CREATE TABLE emails (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  lead_id         uuid REFERENCES leads(id) ON DELETE CASCADE,
  contact_id      uuid REFERENCES contacts(id) ON DELETE SET NULL,
  direction       text NOT NULL,                  -- outbound|inbound
  provider_message_id text,                       -- Gmail message id
  thread_id       text,
  subject         text,
  body            text,
  sent_at         timestamptz,
  opened_at       timestamptz,
  replied_at      timestamptz,
  status          text,                           -- sent|delivered|bounced|replied
  created_at      timestamptz DEFAULT now()
);
CREATE INDEX idx_emails_lead ON emails(lead_id, created_at DESC);
CREATE INDEX idx_emails_thread ON emails(thread_id);

CREATE TABLE meetings (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  lead_id         uuid REFERENCES leads(id) ON DELETE CASCADE,
  contact_id      uuid REFERENCES contacts(id) ON DELETE SET NULL,
  title           text,
  scheduled_at    timestamptz,
  duration_min    int,
  location        text,                           -- url or address
  status          text DEFAULT 'scheduled',       -- scheduled|completed|no_show|canceled
  notes           text,
  created_at      timestamptz DEFAULT now()
);
CREATE INDEX idx_meetings_lead ON meetings(lead_id);

CREATE TABLE tasks (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  lead_id         uuid REFERENCES leads(id) ON DELETE CASCADE,
  assignee_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  title           text NOT NULL,
  description     text,
  due_at          timestamptz,
  status          text NOT NULL DEFAULT 'open',   -- open|done|canceled
  priority        text DEFAULT 'normal',
  created_at      timestamptz DEFAULT now()
);
CREATE INDEX idx_tasks_assignee ON tasks(assignee_user_id, status);

CREATE TABLE notes (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  lead_id         uuid REFERENCES leads(id) ON DELETE CASCADE,
  author_user_id  uuid REFERENCES users(id) ON DELETE SET NULL,
  body            text NOT NULL,
  created_at      timestamptz DEFAULT now()
);

-- Unified timeline / audit trail.
CREATE TABLE activities (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  lead_id         uuid REFERENCES leads(id) ON DELETE CASCADE,
  actor_type      text NOT NULL,                  -- user|agent|system
  actor_id        text,
  verb            text NOT NULL,                  -- e.g. 'stage_changed','email_sent','audit_generated'
  meta            jsonb NOT NULL DEFAULT '{}',
  created_at      timestamptz DEFAULT now()
);
CREATE INDEX idx_activities_lead ON activities(lead_id, created_at DESC);
CREATE INDEX idx_activities_org_time ON activities(organization_id, created_at DESC);
```

## 8. Reports & Content

```sql
CREATE TABLE research_reports (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  kind            report_kind NOT NULL,
  title           text NOT NULL,
  summary         text,
  body            jsonb NOT NULL DEFAULT '{}',    -- structured sections
  doc_url         text,                           -- exported Google Doc/Drive
  lead_id         uuid REFERENCES leads(id) ON DELETE CASCADE, -- nullable (market-wide)
  agent_run_id    uuid,
  created_at      timestamptz DEFAULT now()
);
CREATE INDEX idx_reports_org_kind ON research_reports(organization_id, kind, created_at DESC);

CREATE TABLE trend_reports (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  industry        text,
  period          text,                           -- e.g. '2026-W23'
  signals         jsonb NOT NULL DEFAULT '[]',
  summary         text,
  agent_run_id    uuid,
  created_at      timestamptz DEFAULT now()
);

CREATE TABLE content_library (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  kind            text NOT NULL,                  -- newsletter|template|snippet|swipe
  title           text,
  body            text,
  tags            text[],
  embedding       vector(1536),                   -- pgvector for retrieval
  created_at      timestamptz DEFAULT now()
);
CREATE INDEX idx_content_embedding ON content_library USING ivfflat (embedding vector_cosine_ops);
```

## 9. Search & Scheduling

```sql
CREATE TABLE saved_searches (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name            text NOT NULL,                  -- e.g. "Dental AU Tier A"
  tiers           tier[] NOT NULL,                -- min one
  countries       text[] NOT NULL DEFAULT '{}',
  ai_gaps         text[] NOT NULL DEFAULT '{}',   -- no_chatbot,no_booking,...
  min_score       int NOT NULL DEFAULT 0,
  query           text,                           -- free text
  filters         jsonb NOT NULL DEFAULT '{}',    -- extensible
  cadence         schedule_cadence NOT NULL DEFAULT 'manual',
  cron            text,                           -- e.g. '0 7 * * 1' (Mon 07:00)
  timezone        text DEFAULT 'UTC',
  is_active       boolean NOT NULL DEFAULT true,
  last_run_at     timestamptz,
  next_run_at     timestamptz,
  created_by      uuid REFERENCES users(id),
  created_at      timestamptz DEFAULT now(),
  updated_at      timestamptz DEFAULT now()
);
CREATE INDEX idx_saved_searches_active ON saved_searches(organization_id, is_active, next_run_at);
```

## 10. Apify Intelligence Layer Tables

```sql
-- Registry mapping (tier, source, country) -> actor + default input.
CREATE TABLE apify_actors (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES organizations(id) ON DELETE CASCADE, -- null = global default
  actor_id        text NOT NULL,                  -- apify actor slug/id
  label           text NOT NULL,
  source          data_source NOT NULL,
  supported_tiers tier[] NOT NULL,
  supported_countries text[] NOT NULL DEFAULT '{}',
  default_input   jsonb NOT NULL DEFAULT '{}',
  input_schema    jsonb,                          -- validation for inputs
  cost_per_1k_cents int,                          -- est. for budgeting
  is_enabled      boolean NOT NULL DEFAULT true,
  created_at      timestamptz DEFAULT now()
);
CREATE INDEX idx_actors_routing ON apify_actors(source) WHERE is_enabled;

CREATE TABLE apify_runs (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  actor_ref       uuid REFERENCES apify_actors(id) ON DELETE SET NULL,
  apify_run_id    text UNIQUE,                    -- idempotency w/ Apify
  saved_search_id uuid REFERENCES saved_searches(id) ON DELETE SET NULL,
  tier            tier,
  input           jsonb NOT NULL DEFAULT '{}',
  status          run_status NOT NULL DEFAULT 'queued',
  item_count      int DEFAULT 0,
  cost_cents      bigint DEFAULT 0,
  started_at      timestamptz,
  finished_at     timestamptz,
  error           text,
  created_at      timestamptz DEFAULT now()
);
CREATE INDEX idx_apify_runs_org ON apify_runs(organization_id, created_at DESC);
CREATE INDEX idx_apify_runs_status ON apify_runs(status);

CREATE TABLE apify_datasets (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  apify_run_ref   uuid NOT NULL REFERENCES apify_runs(id) ON DELETE CASCADE,
  apify_dataset_id text,
  item_count      int DEFAULT 0,
  processed_count int DEFAULT 0,
  invalid_count   int DEFAULT 0,
  dedup_merged_count int DEFAULT 0,
  status          run_status NOT NULL DEFAULT 'queued',
  created_at      timestamptz DEFAULT now()
);
```

## 11. Agent & Connector Observability

```sql
CREATE TABLE agent_runs (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  agent           agent_kind NOT NULL,
  lead_id         uuid REFERENCES leads(id) ON DELETE CASCADE,
  job_id          text,                           -- pg-boss job id
  model           text,
  tier            tier,
  status          run_status NOT NULL DEFAULT 'queued',
  input_ref       jsonb NOT NULL DEFAULT '{}',
  output_ref      jsonb NOT NULL DEFAULT '{}',
  input_tokens    int,
  output_tokens   int,
  cost_cents      bigint,
  latency_ms      int,
  error           text,
  started_at      timestamptz,
  finished_at     timestamptz,
  created_at      timestamptz DEFAULT now()
);
CREATE INDEX idx_agent_runs_org ON agent_runs(organization_id, agent, created_at DESC);

CREATE TABLE connector_logs (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  connector       connector_kind NOT NULL,
  operation       text NOT NULL,                  -- e.g. 'gmail.send','apify.runActor'
  status          run_status NOT NULL,
  request_meta    jsonb DEFAULT '{}',
  response_meta   jsonb DEFAULT '{}',
  retries         int DEFAULT 0,
  latency_ms      int,
  cost_cents      bigint DEFAULT 0,
  error           text,
  created_at      timestamptz DEFAULT now()
);
CREATE INDEX idx_connector_logs_org ON connector_logs(organization_id, connector, created_at DESC);

-- Encrypted per-org connector credentials (values encrypted app-side; see Security).
CREATE TABLE connector_credentials (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  connector       connector_kind NOT NULL,
  label           text,
  encrypted_secret bytea NOT NULL,                -- AES-GCM ciphertext
  meta            jsonb NOT NULL DEFAULT '{}',    -- non-secret config, scopes
  is_active       boolean NOT NULL DEFAULT true,
  created_at      timestamptz DEFAULT now(),
  UNIQUE (organization_id, connector, label)
);
```

## 12. Cost Ledger (budget enforcement)

```sql
CREATE TABLE usage_ledger (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  period          date NOT NULL,                  -- month bucket (first day)
  connector       connector_kind,
  cost_cents      bigint NOT NULL DEFAULT 0,
  units           bigint NOT NULL DEFAULT 0,
  created_at      timestamptz DEFAULT now()
);
CREATE INDEX idx_usage_org_period ON usage_ledger(organization_id, period);
```

## 13. Relationships (summary ERD)

```
organizations 1─* organization_members *─1 users
organizations 1─* companies 1─* contacts
companies     1─1 leads (per org)         leads *─1 contacts (primary)
leads 1─* lead_scores | website_audits | outreach_drafts | emails | meetings
      | tasks | notes | activities | agent_runs
companies 1─* competitors | social_profiles | website_audits
organizations 1─* saved_searches 1─* apify_runs 1─* apify_datasets
apify_actors 1─* apify_runs
organizations 1─* research_reports | trend_reports | content_library
organizations 1─* connector_credentials | connector_logs | usage_ledger
```

## 14. Row-Level Security (pattern)

Every tenant table gets:

```sql
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;

CREATE POLICY org_isolation_select ON companies FOR SELECT
  USING (organization_id IN (
    SELECT organization_id FROM organization_members
    WHERE user_id = auth.uid()));

CREATE POLICY org_isolation_write ON companies FOR ALL
  USING (organization_id IN (
    SELECT organization_id FROM organization_members
    WHERE user_id = auth.uid()))
  WITH CHECK (organization_id IN (
    SELECT organization_id FROM organization_members
    WHERE user_id = auth.uid()));
```

Workers use the service role and additionally scope every query by
`organization_id` (defense-in-depth). Write-restriction to admin/owner roles for
sensitive tables (connector_credentials, organizations) handled in policies that
check `role` in `organization_members`.

## 15. Indexing & Performance Notes

- Composite indexes lead with `organization_id` (RLS + tenant queries).
- `gin_trgm_ops` on `companies.name` for fuzzy search; `pg_trgm` extension.
- `ivfflat` on embeddings for RAG retrieval.
- Partition `activities`, `connector_logs`, `agent_runs`, `emails` by month once
  > ~10M rows (see Scalability Plan).
- Denormalized scores on `leads` keep the results grid fast (no join to
  `lead_scores` for the common list view).

## 16. Required Extensions

```sql
CREATE EXTENSION IF NOT EXISTS pgcrypto;   -- gen_random_uuid
CREATE EXTENSION IF NOT EXISTS citext;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS vector;     -- pgvector
```
