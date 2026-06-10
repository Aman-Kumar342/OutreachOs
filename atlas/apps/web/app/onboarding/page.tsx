import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { OnboardingForm } from "./onboarding-form";

export default async function OnboardingPage() {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Already has an org? Go to dashboard.
  const { data: memberships } = await supabase
    .from("organization_members")
    .select("organization_id")
    .eq("user_id", user.id)
    .limit(1);
  if (memberships && memberships.length > 0) redirect("/dashboard");

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-6 py-12">
      <div className="space-y-8">
        <div>
          <span className="text-xs uppercase tracking-[0.18em] text-muted-foreground">ATLAS</span>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">Create your agency</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Signed in as {user.email}. One last step — name your workspace.
          </p>
        </div>
        <OnboardingForm />
      </div>
    </main>
  );
}
