# Bootstrapping the ATLAS database

One-time setup for a fresh Supabase project.

## Prereqs

- Supabase project created
- `.env` filled in with `DIRECT_URL` (the non-pooler direct connection)
- `pnpm install` complete

## Order of operations

```bash
# 1. Extensions (citext, pg_trgm, pgcrypto, vector)
psql "$DIRECT_URL" -v ON_ERROR_STOP=1 -f packages/db/policies/000_extensions.sql

# 2. Push the Drizzle schema (creates all 26 tables + indexes + enums)
pnpm db:push

# 3. RLS helper functions (SECURITY DEFINER)
psql "$DIRECT_URL" -v ON_ERROR_STOP=1 -f packages/db/policies/001_helpers.sql

# 4. Enable RLS + apply policies on every tenant table
psql "$DIRECT_URL" -v ON_ERROR_STOP=1 -f packages/db/policies/002_rls.sql

# 5. RUN THE ISOLATION TEST (Phase 0 acceptance gate)
psql "$DIRECT_URL" -v ON_ERROR_STOP=1 -f packages/db/policies/003_isolation_test.sql
# Expected: prints "✅ RLS isolation test passed."
```

## Notes

- `003_isolation_test.sql` runs inside a transaction and `ROLLBACK`s, so it
  never leaves seed data behind.
- If you re-run the test repeatedly the slug collision is avoided because the
  org slugs include a per-user-id suffix.
- The supabase service role bypasses RLS by default; the workers explicitly
  scope every query by `organization_id` as defense-in-depth.
- After step 4, the web app's signup flow will Just Work — first user becomes
  the `owner` of a newly-created org.
