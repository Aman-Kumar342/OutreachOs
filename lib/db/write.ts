// Write-through state writer (server only).
//
// Writes a state document to BOTH the local state/<key>.json file and the
// Supabase app_state table, so anything we extract or change lands in both.
// The local file stays the canonical source the agents write; the Supabase
// upsert is best-effort and logged on failure (reads fall back to JSON).
//
// Requires SUPABASE_SERVICE_ROLE_KEY (server-only) to write to Supabase. If it
// is absent (e.g. dev server booted without .env.local), it writes the file
// only and the sync watcher / seed can reconcile later.

import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import ws from "ws";

// supabase-js v2 needs a global WebSocket; Node 20 has none natively.
if (typeof (globalThis as { WebSocket?: unknown }).WebSocket === "undefined") {
  (globalThis as { WebSocket?: unknown }).WebSocket = ws as unknown;
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

let admin: SupabaseClient | null = null;
if (url && serviceKey) {
  admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

export const writeThroughEnabled = admin !== null;

export async function writeStateDoc<T>(key: string, data: T): Promise<void> {
  // Local first (canonical).
  writeFileSync(join(process.cwd(), "state", `${key}.json`), JSON.stringify(data, null, 2));
  // Then Supabase (best-effort).
  if (!admin) return;
  try {
    const { error } = await admin.from("app_state").upsert({ key, data }, { onConflict: "key" });
    if (error) {
      // eslint-disable-next-line no-console
      console.warn(`[write] supabase upsert "${key}" failed: ${error.message} — local file is still updated`);
    }
  } catch (e) {
    // eslint-disable-next-line no-console
    console.warn(`[write] supabase upsert "${key}" threw — local file is still updated`, e);
  }
}
