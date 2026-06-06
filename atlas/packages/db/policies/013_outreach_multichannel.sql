-- Multi-channel outreach: per-draft cadence day + Hunter.io as a per-org connector.
-- LinkedIn is now a MANUAL channel (open profile / DM yourself, then "mark sent"),
-- so no provider automation tables are needed — we reuse leads.linkedin_status and
-- emails.channel (added in 012) plus the cadence offset below.

-- Hunter.io contact-enrichment provider, stored as an encrypted per-org connector
-- (consistent with Apify/NVIDIA — no API key in .env).
ALTER TYPE connector_kind ADD VALUE IF NOT EXISTS 'hunter';

-- Suggested day (offset from sequence start) each draft should go out — drives the
-- unified email + LinkedIn timeline shown in the outreach plan. Email steps still send
-- automatically on the sequence engine's cadence; LinkedIn steps are manual reminders.
ALTER TABLE outreach_drafts ADD COLUMN IF NOT EXISTS send_offset_days integer;
