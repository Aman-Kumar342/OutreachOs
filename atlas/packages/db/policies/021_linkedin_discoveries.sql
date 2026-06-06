-- LinkedIn Studio's own persistent store of discovered people (independent of the shared candidate pool).
CREATE TABLE IF NOT EXISTS linkedin_discoveries (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  handle          text NOT NULL,
  person          text,
  title           text,
  company         text,
  location        text,
  url             text,
  niche           text,
  status          text NOT NULL DEFAULT 'new',
  lead_id         uuid,
  discovered_at   timestamptz NOT NULL DEFAULT now(),
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_li_discovery_org_handle ON linkedin_discoveries (organization_id, handle);
CREATE INDEX IF NOT EXISTS idx_li_discovery_org_status ON linkedin_discoveries (organization_id, status);
