-- Multi-inbox sending: many mailboxes per org with daily caps + rotation for volume cold email.
CREATE TABLE IF NOT EXISTS sending_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  type text NOT NULL,                       -- gmail | smtp
  from_email text NOT NULL,
  from_name text,
  encrypted_secret bytea NOT NULL,
  daily_cap integer NOT NULL DEFAULT 35,
  sent_today integer NOT NULL DEFAULT 0,
  sent_date text,
  status text NOT NULL DEFAULT 'warming',   -- warming | active | paused | error
  last_sent_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_sending_accounts_org ON sending_accounts (organization_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_sending_accounts_org_email ON sending_accounts (organization_id, from_email);

ALTER TABLE outreach_sequence_state ADD COLUMN IF NOT EXISTS sending_account_id uuid;
