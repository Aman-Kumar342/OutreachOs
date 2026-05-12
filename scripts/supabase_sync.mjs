// Continuous Supabase sync: mirror every state/*.json change into app_state.
//
// Catches data written by ANY source (Python validators, Node scrapers, the
// app's API routes, agents, manual edits). Does a full sync on start, then
// watches the state dir and upserts each changed .json (debounced).
//
// Usage:  npm run sync:supabase   (keep it running alongside `npm run dev`)
//
// Requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local.

import { readdir, readFile } from "node:fs/promises";
import { watch } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import ws from "ws";

if (!globalThis.WebSocket) globalThis.WebSocket = ws;

const __dirname = dirname(fileURLToPath(import.meta.url));
const STATE_DIR = join(__dirname, "..", "state");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error("Missing env. Need NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local.");
  process.exit(1);
}

const supabase = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const now = () => new Date().toISOString().slice(11, 19);

async function upsertFile(file) {
  if (!file.endsWith(".json")) return;
  const key = file.replace(/\.json$/, "");
  let data;
  try {
    data = JSON.parse(await readFile(join(STATE_DIR, file), "utf8"));
  } catch (e) {
    console.warn(`  skip ${file}: ${e.message}`);
    return;
  }
  const { error } = await supabase.from("app_state").upsert({ key, data }, { onConflict: "key" });
  console.log(error ? `  ✗ ${key}: ${error.message}` : `  ✓ ${key} @ ${now()}`);
}

// Full sync on start.
const files = (await readdir(STATE_DIR)).filter((f) => f.endsWith(".json"));
console.log(`[sync] initial sync of ${files.length} state docs ...`);
for (const f of files) await upsertFile(f);

// Watch for changes (debounced per file).
const timers = new Map();
console.log(`[sync] watching ${STATE_DIR} (top-level *.json). Ctrl+C to stop.`);
watch(STATE_DIR, (_event, filename) => {
  if (!filename || !filename.endsWith(".json")) return;
  clearTimeout(timers.get(filename));
  timers.set(filename, setTimeout(() => upsertFile(filename), 300));
});
