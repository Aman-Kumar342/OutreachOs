"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "org";
}

export type AuthState = { error?: string; notice?: string } | null;

export async function signInAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  redirect("/dashboard");
}

export async function signUpAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const fullName = String(formData.get("full_name") ?? "");
  const orgName = String(formData.get("org_name") ?? "");
  const supabase = await createSupabaseServerClient();

  const { data: signUp, error: signUpErr } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName } },
  });
  if (signUpErr || !signUp.user) return { error: signUpErr?.message ?? "Sign-up failed" };

  // If email confirmation is enabled, there is no session yet — the user must
  // confirm via email before they can be bootstrapped/logged in.
  if (!signUp.session) {
    return {
      notice:
        "Account created. Check your email to confirm, then sign in. " +
        "(Tip: disable 'Confirm email' in Supabase Auth settings for instant access.)",
    };
  }

  const userId = signUp.user.id;

  // Bootstrap org + membership + profile atomically via a SECURITY DEFINER
  // function (RLS would otherwise block a brand-new user's first inserts).
  const { error: bootErr } = await supabase.rpc("atlas_bootstrap_org", {
    p_name: orgName || "My Agency",
    p_slug: slugify(orgName) + "-" + userId.slice(0, 6),
    p_full_name: fullName || null,
  });
  if (bootErr) return { error: bootErr.message };

  revalidatePath("/", "layout");
  redirect("/dashboard");
}

export async function signOutAction() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/login");
}
