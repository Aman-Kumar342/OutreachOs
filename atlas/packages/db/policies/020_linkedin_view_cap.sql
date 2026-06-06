ALTER TABLE linkedin_accounts ADD COLUMN IF NOT EXISTS view_cap integer NOT NULL DEFAULT 80;
ALTER TABLE linkedin_accounts ADD COLUMN IF NOT EXISTS views_today integer NOT NULL DEFAULT 0;
