# RLS Policies

These SQL files are applied **after** `drizzle-kit push`/`migrate`. They enable
RLS on every tenant table and add tier-based read/write policies.

## Apply order

```bash
psql "$DIRECT_URL" -f 000_extensions.sql
psql "$DIRECT_URL" -f 001_helpers.sql
psql "$DIRECT_URL" -f 002_rls.sql
```

(Or use Supabase SQL Editor → paste files in order.)

## Why a SECURITY DEFINER helper?

Naïve RLS that does `EXISTS (SELECT ... FROM organization_members WHERE user_id = auth.uid())`
will trigger RLS on `organization_members` itself — recursive and slow.
`atlas_current_user_orgs()` bypasses that with `SECURITY DEFINER`, returning
exactly the orgs the calling user belongs to. All policies funnel through it.

## Defense in depth

The worker tier uses the `service_role` (RLS-bypassing) Supabase key. Every
worker query MUST explicitly include `WHERE organization_id = $1`. The policies
above protect the web tier; the explicit scoping protects the worker tier.

## Isolation test (Phase 0 milestone)

```sql
SET LOCAL ROLE authenticated;
SET LOCAL "request.jwt.claims" = '{"sub":"<user_in_org_A>"}';
SELECT count(*) FROM companies WHERE organization_id = '<org_B_id>'; -- must be 0
```
