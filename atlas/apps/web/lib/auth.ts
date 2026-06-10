import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "./supabase/server";

/**
 * Resolve the authenticated user + their org context for server components.
 * Redirects to /login if no session.
 *
 * Returns the first org the user belongs to; multi-org switching is a
 * post-v1 feature. Org id is selected via RLS-safe query.
 */
export async function requireUser() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: memberships } = await supabase
    .from("organization_members")
    .select("organization_id, role, organizations(name, slug)")
    .eq("user_id", user.id)
    .limit(1);

  const membership = memberships?.[0];
  if (!membership) {
    // Authenticated but no org yet — kick to onboarding.
    redirect("/onboarding");
  }

  return {
    user,
    orgId: membership.organization_id,
    role: membership.role,
    supabase,
  };
}

export async function getOptionalUser() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}
