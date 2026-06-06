-- LinkedIn outreach channel: connected accounts + per-lead sequence state.
-- Mirrors the email sending engine but gated on connection acceptance.

-- Allow storing the LinkedIn (Unipile) provider credential as a connector.
ALTER TYPE connector_kind ADD VALUE IF NOT EXISTS 'linkedin';

-- A LinkedIn account we send from (via a provider like Unipile).
CREATE TABLE IF NOT EXISTS linkedin_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'unipile',
  provider_account_id text NOT NULL,
  name text,
  profile_url text,
  encrypted_secret bytea,
  connect_cap integer NOT NULL DEFAULT 25,
  msg_cap integer NOT NULL DEFAULT 50,
  connects_today integer NOT NULL DEFAULT 0,
  msgs_today integer NOT NULL DEFAULT 0,
  sent_date text,
  status text NOT NULL DEFAULT 'active',     -- warming | active | paused | error
  last_sent_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_linkedin_accounts_org ON linkedin_accounts (organization_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_linkedin_accounts_org_provider_acct
  ON linkedin_accounts (organization_id, provider_account_id);

-- Per-lead LinkedIn sequence (invite -> accept -> DM -> follow-ups).
CREATE TABLE IF NOT EXISTS linkedin_sequence_state (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  lead_id uuid NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'invite_sent', -- invite_sent | connected | messaging | completed | stopped | paused | failed
  linkedin_account_id uuid,
  provider_profile_id text,
  chat_id text,
  profile_url text,
  current_step integer NOT NULL DEFAULT 0,
  total_steps integer NOT NULL DEFAULT 1,
  invited_at timestamptz,
  accepted_at timestamptz,
  next_send_at timestamptz,
  last_sent_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_li_seq_state_lead ON linkedin_sequence_state (lead_id);

-- LinkedIn channel status on leads (independent of the email outreach_status).
ALTER TABLE leads ADD COLUMN IF NOT EXISTS linkedin_status text;

-- Distinguish LinkedIn messages from emails in the shared messages table.
ALTER TABLE emails ADD COLUMN IF NOT EXISTS channel text NOT NULL DEFAULT 'email';
