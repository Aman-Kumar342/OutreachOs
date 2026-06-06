-- ATLAS — Global default actor registry seed.
-- These are the out-of-box Apify actors mapped to (tier, source).
-- organization_id = NULL means these are global defaults; orgs can override.
--
-- Usage: psql "$DIRECT_URL" -v ON_ERROR_STOP=1 -f actors.sql

INSERT INTO apify_actors (organization_id, actor_id, label, source, supported_tiers, supported_countries, default_input, cost_per_1k_cents, is_enabled)
VALUES

-- ===== GOOGLE MAPS — Primary for Tier A/B/D =====
(NULL,
 'compass/crawler-google-places',
 'Google Maps Places',
 'google_maps',
 ARRAY['A','B','D']::tier[],
 ARRAY['US','CA','AU','UK','NZ','SG'],
 '{
    "maxCrawledPlacesPerSearch": 200,
    "language": "en",
    "includeWebResults": false
  }'::jsonb,
 25,  -- ~$0.25 per 1k results
 true),

-- ===== APOLLO — Company + contact enrichment for Tier A/B =====
(NULL,
 'curious_coder/apollo-io-scraper',
 'Apollo Company Scraper',
 'apollo',
 ARRAY['A','B']::tier[],
 ARRAY['US','CA','AU','UK'],
 '{
    "maxItems": 100
  }'::jsonb,
 50,
 true),

-- ===== FACEBOOK — Tier D (no-website businesses) =====
(NULL,
 'apify/facebook-pages-scraper',
 'Facebook Business Pages',
 'facebook',
 ARRAY['D']::tier[],
 ARRAY['US','CA','AU','UK'],
 '{
    "maxPages": 100
  }'::jsonb,
 30,
 true),

-- ===== INSTAGRAM — Tier C (solopreneurs / creators) =====
(NULL,
 'apify/instagram-profile-scraper',
 'Instagram Profiles',
 'instagram',
 ARRAY['C']::tier[],
 ARRAY['US','CA','AU','UK'],
 '{
    "resultsLimit": 100
  }'::jsonb,
 30,
 true),

-- ===== TWITTER/X — Tier C =====
(NULL,
 'apidojo/tweet-scraper',
 'Twitter/X Profiles',
 'twitter',
 ARRAY['C']::tier[],
 ARRAY['US','CA','AU','UK'],
 '{
    "maxItems": 100
  }'::jsonb,
 40,
 true),

-- ===== YOUTUBE — Tier C =====
(NULL,
 'streamers/youtube-scraper',
 'YouTube Channel Scraper',
 'youtube',
 ARRAY['C']::tier[],
 ARRAY['US','CA','AU','UK'],
 '{
    "maxResults": 100
  }'::jsonb,
 20,
 true),

-- ===== PRODUCT HUNT — Tier C =====
(NULL,
 'drobnikj/product-hunt-scraper',
 'Product Hunt Scraper',
 'product_hunt',
 ARRAY['C']::tier[],
 ARRAY['US','CA','AU','UK'],
 '{
    "maxItems": 100
  }'::jsonb,
 15,
 true),

-- ===== DIRECTORIES — Tier A/B =====
(NULL,
 'canadesk/yelp-scraper',
 'Yelp Business Directory',
 'directory',
 ARRAY['A','B']::tier[],
 ARRAY['US','CA','AU','UK'],
 '{
    "maxItems": 100
  }'::jsonb,
 20,
 true)

ON CONFLICT DO NOTHING;

-- NOTE: Actor IDs above are representative/popular Apify actors. Validate
-- availability in the Apify Store before production use. The registry is
-- designed to be updated without code changes — just INSERT/UPDATE rows.
