-- Idempotent reply recording: one inbound/outbound row per provider message id
-- per org. Lets the Gmail + IMAP pollers use ON CONFLICT DO NOTHING so concurrent
-- polls can't double-record (or double-route) the same reply.
-- Partial (provider_message_id IS NOT NULL) so rows without a provider id are unaffected.
CREATE UNIQUE INDEX IF NOT EXISTS uq_emails_org_provider_msg
  ON emails (organization_id, provider_message_id)
  WHERE provider_message_id IS NOT NULL;
