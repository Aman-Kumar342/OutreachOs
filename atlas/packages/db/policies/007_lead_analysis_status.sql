-- Per-lead website-analysis status so the UI can show which leads are enriched.
ALTER TABLE leads ADD COLUMN IF NOT EXISTS analysis_status text;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS analysis_completed_at timestamptz;
