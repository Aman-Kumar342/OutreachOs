-- ATLAS — Org bootstrap function.
--
-- A brand-new authenticated user has no org yet, so RLS (which scopes everything
-- to org membership) blocks them from inserting their first organization,
-- membership, and profile row. This SECURITY DEFINER function performs that
-- bootstrap atomically, elevated, but only ever for the *calling* user
-- (auth.uid()), so it can't be abused to act as someone else.

CREATE OR REPLACE FUNCTION public.atlas_bootstrap_org(
  p_name text,
  p_slug text,
  p_full_name text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user  uuid := auth.uid();
  v_email text;
  v_org   uuid;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT email INTO v_email FROM auth.users WHERE id = v_user;

  -- Profile row (mirror of auth.users).
  INSERT INTO public.users (id, email, full_name)
    VALUES (v_user, v_email, p_full_name)
    ON CONFLICT (id) DO UPDATE
      SET email = EXCLUDED.email,
          full_name = COALESCE(EXCLUDED.full_name, public.users.full_name);

  -- The organization.
  INSERT INTO public.organizations (name, slug)
    VALUES (p_name, p_slug)
    RETURNING id INTO v_org;

  -- Owner membership for the creator.
  INSERT INTO public.organization_members (organization_id, user_id, role)
    VALUES (v_org, v_user, 'owner');

  RETURN v_org;
END $$;

REVOKE ALL ON FUNCTION public.atlas_bootstrap_org(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.atlas_bootstrap_org(text, text, text) TO authenticated;
