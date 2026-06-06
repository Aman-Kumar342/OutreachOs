-- ATLAS — RLS helper functions.
--
-- These run as SECURITY DEFINER so they can read organization_members without
-- being subject to RLS recursion. They are the *only* trusted way for policies
-- to resolve "what orgs can the current user see?".

CREATE OR REPLACE FUNCTION public.atlas_current_user_orgs()
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT organization_id
  FROM public.organization_members
  WHERE user_id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.atlas_user_has_role_in_org(p_org uuid, p_roles text[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.organization_members
    WHERE user_id = auth.uid()
      AND organization_id = p_org
      AND role::text = ANY(p_roles)
  );
$$;

REVOKE ALL ON FUNCTION public.atlas_current_user_orgs() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.atlas_current_user_orgs() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.atlas_user_has_role_in_org(uuid, text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.atlas_user_has_role_in_org(uuid, text[]) TO authenticated, service_role;
