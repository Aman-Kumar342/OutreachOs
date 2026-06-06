-- Add prospeo (email enrichment) + smartlead (SMTP sending) to connector_kind.
-- Idempotent: ADD VALUE IF NOT EXISTS is safe to re-run.
ALTER TYPE connector_kind ADD VALUE IF NOT EXISTS 'prospeo';
ALTER TYPE connector_kind ADD VALUE IF NOT EXISTS 'smartlead';
