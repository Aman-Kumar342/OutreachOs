-- ATLAS — add 'web_search' to the data_source enum + seed the Google SERP actor.
-- Idempotent.

DO $$ BEGIN
  ALTER TYPE data_source ADD VALUE IF NOT EXISTS 'web_search';
EXCEPTION WHEN others THEN NULL;
END $$;

-- Seed a global web-search actor (Google SERP scraper). Tiers A/B/C — flexible
-- for intent-based discovery of companies + founders.
INSERT INTO apify_actors (organization_id, actor_id, label, source, supported_tiers, supported_countries, default_input, cost_per_1k_cents, is_enabled)
SELECT NULL, 'apify/google-search-scraper', 'Google Web Search', 'web_search',
  ARRAY['A','B','C']::tier[], ARRAY['US','CA','AU','UK','NZ','SG'],
  '{ "maxPagesPerQuery": 2, "resultsPerPage": 20, "languageCode": "en" }'::jsonb,
  35, true
WHERE NOT EXISTS (
  SELECT 1 FROM apify_actors WHERE source = 'web_search' AND organization_id IS NULL
);
