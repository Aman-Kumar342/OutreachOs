import { createBrowserClient } from "@supabase/ssr";

/** Browser-side Supabase client — RLS as the authenticated user. */
export function createSupabaseBrowserClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
