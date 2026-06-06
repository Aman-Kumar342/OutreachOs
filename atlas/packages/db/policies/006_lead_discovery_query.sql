-- Adds discovery_query to leads so the leads grid can group by the search that produced each lead.
ALTER TABLE leads ADD COLUMN IF NOT EXISTS discovery_query text;
CREATE INDEX IF NOT EXISTS idx_leads_org_query ON leads (organization_id, discovery_query);
