-- ATLAS — Row-Level Security.
--
-- Pattern: every tenant table has org-isolation policies keyed on
--   organization_id IN (SELECT atlas_current_user_orgs())
-- Sensitive tables (connector_credentials, organization_members, organizations)
-- add a role gate so only owner/admin can write.
--
-- The service_role bypasses RLS by default in Supabase; the worker tier
-- additionally scopes every query by organization_id for defense-in-depth.

-- ============================================================================
-- IDENTITY
-- ============================================================================

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
-- Users can read their own row and rows of users in their orgs.
CREATE POLICY users_self_read ON public.users FOR SELECT
  USING (id = auth.uid()
      OR id IN (
        SELECT m.user_id FROM public.organization_members m
        WHERE m.organization_id IN (SELECT public.atlas_current_user_orgs())
      ));
CREATE POLICY users_self_write ON public.users FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
CREATE POLICY org_member_select ON public.organizations FOR SELECT
  USING (id IN (SELECT public.atlas_current_user_orgs()));
CREATE POLICY org_admin_update ON public.organizations FOR UPDATE
  USING (public.atlas_user_has_role_in_org(id, ARRAY['owner','admin']))
  WITH CHECK (public.atlas_user_has_role_in_org(id, ARRAY['owner','admin']));
CREATE POLICY org_owner_delete ON public.organizations FOR DELETE
  USING (public.atlas_user_has_role_in_org(id, ARRAY['owner']));

ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY members_select ON public.organization_members FOR SELECT
  USING (organization_id IN (SELECT public.atlas_current_user_orgs()));
CREATE POLICY members_admin_write ON public.organization_members FOR ALL
  USING (public.atlas_user_has_role_in_org(organization_id, ARRAY['owner','admin']))
  WITH CHECK (public.atlas_user_has_role_in_org(organization_id, ARRAY['owner','admin']));

-- ============================================================================
-- CRM + COMPANIES + LEADS + SCORES
-- ============================================================================
-- Default isolation: all org members can read; member/admin/owner can write.

DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT unnest(ARRAY[
    'companies','contacts','leads','lead_scores',
    'website_audits','competitors','social_profiles',
    'outreach_campaigns','outreach_drafts','emails','meetings',
    'tasks','notes','activities',
    'research_reports','trend_reports','content_library',
    'saved_searches',
    'apify_actors','apify_runs','apify_datasets',
    'agent_runs','connector_logs','usage_ledger'
  ])
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', t);
    EXECUTE format($p$
      CREATE POLICY %I ON public.%I FOR SELECT
        USING (organization_id IN (SELECT public.atlas_current_user_orgs()));
    $p$, t || '_org_select', t);
    EXECUTE format($p$
      CREATE POLICY %I ON public.%I FOR INSERT
        WITH CHECK (organization_id IN (SELECT public.atlas_current_user_orgs())
                AND public.atlas_user_has_role_in_org(organization_id, ARRAY['owner','admin','member']));
    $p$, t || '_org_insert', t);
    EXECUTE format($p$
      CREATE POLICY %I ON public.%I FOR UPDATE
        USING (organization_id IN (SELECT public.atlas_current_user_orgs())
           AND public.atlas_user_has_role_in_org(organization_id, ARRAY['owner','admin','member']))
        WITH CHECK (organization_id IN (SELECT public.atlas_current_user_orgs()));
    $p$, t || '_org_update', t);
    EXECUTE format($p$
      CREATE POLICY %I ON public.%I FOR DELETE
        USING (organization_id IN (SELECT public.atlas_current_user_orgs())
           AND public.atlas_user_has_role_in_org(organization_id, ARRAY['owner','admin']));
    $p$, t || '_org_delete', t);
  END LOOP;
END $$;

-- ============================================================================
-- CONNECTOR CREDENTIALS (most sensitive — admin/owner only)
-- ============================================================================

ALTER TABLE public.connector_credentials ENABLE ROW LEVEL SECURITY;

CREATE POLICY cred_admin_select ON public.connector_credentials FOR SELECT
  USING (public.atlas_user_has_role_in_org(organization_id, ARRAY['owner','admin']));
CREATE POLICY cred_admin_write ON public.connector_credentials FOR ALL
  USING (public.atlas_user_has_role_in_org(organization_id, ARRAY['owner','admin']))
  WITH CHECK (public.atlas_user_has_role_in_org(organization_id, ARRAY['owner','admin']));
