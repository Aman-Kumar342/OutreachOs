-- Outreach phase: lead outreach state + asset suggestion, draft lifecycle, sequence state.
ALTER TABLE leads ADD COLUMN IF NOT EXISTS outreach_status text;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS suggested_asset jsonb;

ALTER TABLE outreach_drafts ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pending';
ALTER TABLE outreach_drafts ADD COLUMN IF NOT EXISTS send_at timestamptz;
ALTER TABLE outreach_drafts ADD COLUMN IF NOT EXISTS sent_at timestamptz;
ALTER TABLE outreach_drafts ADD COLUMN IF NOT EXISTS evidence text;

CREATE TABLE IF NOT EXISTS outreach_sequence_state (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  lead_id uuid NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'active',
  channel outreach_channel NOT NULL DEFAULT 'email',
  current_step integer NOT NULL DEFAULT 1,
  total_steps integer NOT NULL DEFAULT 1,
  thread_id text,
  next_send_at timestamptz,
  last_sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_seq_state_lead ON outreach_sequence_state (lead_id);
CREATE INDEX IF NOT EXISTS idx_leads_org_outreach ON leads (organization_id, outreach_status);
