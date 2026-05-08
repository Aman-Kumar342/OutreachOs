// Supabase-backed state store.
//
// The dashboard's source of truth is the `app_state` table: one row per
// state document, shape (key text primary key, data jsonb). Each row's
// `data` is the full contents of the matching state/<key>.json file.
//
// getStateDoc(key, fallback) reads one document. If Supabase is not
// configured (env vars missing) or a read fails, it returns the bundled
// JSON fallback so the dashboard still renders. This keeps the agent
// JSON-write contract intact: agents write state/*.json, a seed pushes
// them to Supabase, and the UI reads from Supabase.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import ws from "ws";

// supabase-js v2 builds a realtime client that needs a global WebSocket.
// Node 20 (this runtime) has none natively, so polyfill with `ws`.
if (typeof (globalThis as { WebSocket?: unknown }).WebSocket === "undefined") {
  (globalThis as { WebSocket?: unknown }).WebSocket = ws as unknown;
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let client: SupabaseClient | null = null;
if (url && anonKey) {
  client = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
} else if (process.env.NODE_ENV !== "production") {
  // eslint-disable-next-line no-console
  console.warn(
    "[state-store] Supabase env vars not set — falling back to bundled state/*.json"
  );
}

export const supabaseEnabled = client !== null;

export async function getStateDoc<T>(key: string, fallback: T): Promise<T> {
  if (!client) return fallback;
  try {
    const { data, error } = await client
      .from("app_state")
      .select("data")
      .eq("key", key)
      .maybeSingle();
    if (error) {
      // eslint-disable-next-line no-console
      console.warn(`[state-store] read "${key}" failed: ${error.message} — using fallback`);
      return fallback;
    }
    if (!data) return fallback; // row not seeded yet
    return data.data as T;
  } catch (e) {
    // eslint-disable-next-line no-console
    console.warn(`[state-store] read "${key}" threw — using fallback`, e);
    return fallback;
  }
}
