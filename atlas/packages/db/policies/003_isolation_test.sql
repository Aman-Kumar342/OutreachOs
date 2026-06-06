-- ATLAS — RLS isolation acceptance test (Phase 0 milestone).
--
-- Goal: prove that a user authenticated to org A cannot read org B's data
-- through any RLS-protected table. Run inside a transaction; ROLLBACK at the
-- end leaves the database unchanged.
--
-- Usage:
--   psql "$DIRECT_URL" -v ON_ERROR_STOP=1 -f 003_isolation_test.sql
--
-- The test relies only on built-in Postgres + Supabase auth.uid() shimming.
-- It does NOT require Supabase Auth users to exist; we set request.jwt.claims
-- directly to simulate two distinct authenticated identities.

\set ON_ERROR_STOP on
BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Seed two orgs, each with one user (as the service role / bypassing RLS).
-- ---------------------------------------------------------------------------
SET LOCAL role = postgres;  -- or service_role in Supabase

DO $$
DECLARE
  user_a uuid := '00000000-0000-0000-0000-00000000000a';
  user_b uuid := '00000000-0000-0000-0000-00000000000b';
  org_a  uuid;
  org_b  uuid;
BEGIN
  INSERT INTO public.users(id, email) VALUES
    (user_a, 'a@test.local'),
    (user_b, 'b@test.local')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.organizations(name, slug)
    VALUES ('Org A', 'rls-test-a-' || substr(user_a::text, 1, 6))
  RETURNING id INTO org_a;
  INSERT INTO public.organizations(name, slug)
    VALUES ('Org B', 'rls-test-b-' || substr(user_b::text, 1, 6))
  RETURNING id INTO org_b;

  INSERT INTO public.organization_members(organization_id, user_id, role) VALUES
    (org_a, user_a, 'owner'),
    (org_b, user_b, 'owner');

  -- One company per org for the read tests.
  INSERT INTO public.companies(organization_id, tier, name, primary_source, has_website)
    VALUES (org_a, 'A', 'Org A Co', 'manual', true),
           (org_b, 'A', 'Org B Co', 'manual', true);

  -- Stash ids for the assertions below.
  PERFORM set_config('atlas.test_org_a', org_a::text, false);
  PERFORM set_config('atlas.test_org_b', org_b::text, false);
  PERFORM set_config('atlas.test_user_a', user_a::text, false);
  PERFORM set_config('atlas.test_user_b', user_b::text, false);
END $$;

-- ---------------------------------------------------------------------------
-- 2. Authenticate as user A; assert they see ONLY org A's data.
-- ---------------------------------------------------------------------------
SET LOCAL role = authenticated;
SELECT set_config(
  'request.jwt.claims',
  json_build_object('sub', current_setting('atlas.test_user_a'))::text,
  true
);

DO $$
DECLARE
  org_b uuid := current_setting('atlas.test_org_b')::uuid;
  org_a uuid := current_setting('atlas.test_org_a')::uuid;
  cnt_visible_b int;
  cnt_visible_a int;
BEGIN
  SELECT count(*) INTO cnt_visible_b
    FROM public.companies WHERE organization_id = org_b;
  IF cnt_visible_b <> 0 THEN
    RAISE EXCEPTION 'RLS LEAK: user A saw % rows of org B companies', cnt_visible_b;
  END IF;

  SELECT count(*) INTO cnt_visible_a
    FROM public.companies WHERE organization_id = org_a;
  IF cnt_visible_a <> 1 THEN
    RAISE EXCEPTION 'RLS BROKEN: user A should see 1 own company, saw %', cnt_visible_a;
  END IF;

  RAISE NOTICE 'PASS: user A sees own org (1) and not org B (0).';
END $$;

-- ---------------------------------------------------------------------------
-- 3. Attempt cross-org WRITE — must be blocked.
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  org_b uuid := current_setting('atlas.test_org_b')::uuid;
  wrote boolean := false;
BEGIN
  BEGIN
    INSERT INTO public.companies(organization_id, tier, name, primary_source, has_website)
      VALUES (org_b, 'A', 'Cross-tenant injection', 'manual', true);
    wrote := true;
  EXCEPTION WHEN OTHERS THEN
    -- expected
    NULL;
  END;

  IF wrote THEN
    RAISE EXCEPTION 'RLS LEAK: user A managed to insert into org B';
  END IF;
  RAISE NOTICE 'PASS: cross-org INSERT blocked.';
END $$;

-- ---------------------------------------------------------------------------
-- 4. Now switch to user B and re-check the inverse.
-- ---------------------------------------------------------------------------
SELECT set_config(
  'request.jwt.claims',
  json_build_object('sub', current_setting('atlas.test_user_b'))::text,
  true
);

DO $$
DECLARE
  org_a uuid := current_setting('atlas.test_org_a')::uuid;
  cnt int;
BEGIN
  SELECT count(*) INTO cnt FROM public.companies WHERE organization_id = org_a;
  IF cnt <> 0 THEN
    RAISE EXCEPTION 'RLS LEAK: user B saw % rows of org A companies', cnt;
  END IF;
  RAISE NOTICE 'PASS: user B isolated from org A.';
END $$;

-- ---------------------------------------------------------------------------
-- 5. Cleanup — ROLLBACK so the test never leaves rows behind.
-- ---------------------------------------------------------------------------
ROLLBACK;

\echo '✅ RLS isolation test passed.'
