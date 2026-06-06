CREATE TABLE IF NOT EXISTS suppressions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  value text NOT NULL,
  kind text NOT NULL DEFAULT 'email',
  reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_suppressions_org_value ON suppressions (organization_id, value);
CREATE INDEX IF NOT EXISTS idx_suppressions_org ON suppressions (organization_id);
