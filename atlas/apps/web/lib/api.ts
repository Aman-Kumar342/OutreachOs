import { createSupabaseBrowserClient } from "./supabase/browser";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

/**
 * Authenticated fetch to the NestJS backend. Automatically attaches the
 * Supabase session JWT as a Bearer token.
 */
export async function apiFetch(
  path: string,
  opts: RequestInit = {},
): Promise<Response> {
  const supabase = createSupabaseBrowserClient();
  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token;

  return fetch(`${API_URL}${path}`, {
    ...opts,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...opts.headers,
    },
  });
}
