-- ATLAS — required Postgres extensions.
-- Apply once per database. Idempotent.

CREATE EXTENSION IF NOT EXISTS pgcrypto;   -- gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS citext;     -- case-insensitive text
CREATE EXTENSION IF NOT EXISTS pg_trgm;    -- trigram indexes for fuzzy search
CREATE EXTENSION IF NOT EXISTS vector;     -- pgvector for RAG embeddings
