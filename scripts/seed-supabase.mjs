// Seed Supabase from state/*.json.
//
// Reads every state/*.json file and upserts it into the app_state table as
// one row per file: { key: <filename-without-ext>, data: <file contents> }.
//
// Usage (Node 22+, loads .env.local automatically):
//   npm run seed:supabase
// or explicitly:
//   node --env-file=.env.local scripts/seed-supabase.mjs
//
// Requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.
// Run supabase/schema.sql in the SQL Editor first to create the table.

import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import ws from "ws";

// supabase-js v2 builds a realtime client that needs a global WebSocket.
// Node 20 has none natively, so polyfill with `ws`.
if (!globalThis.WebSocket) globalThis.WebSocket = ws;

const __dirname = dirname(fileURLToPath(import.meta.url));
const STATE_DIR = join(__dirname, "..", "state");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error(
    "Missing env. Need NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.\n" +
      "Set them in .env.local, then run: npm run seed:supabase"
  );
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function main() {
  const files = (await readdir(STATE_DIR)).filter((f) => f.endsWith(".json"));
  if (files.length === 0) {
    console.error(`No .json files found in ${STATE_DIR}`);
    process.exit(1);
  }

  const rows = [];
  for (const file of files) {
    const key = file.replace(/\.json$/, "");
    const raw = await readFile(join(STATE_DIR, file), "utf8");
    let data;
    try {
      data = JSON.parse(raw);
    } catch (e) {
      console.error(`  ✗ ${file}: invalid JSON — ${e.message}`);
      process.exit(1);
    }
    rows.push({ key, data });
  }

  console.log(`Seeding ${rows.length} documents into app_state ...`);

  const { error } = await supabase
    .from("app_state")
    .upsert(rows, { onConflict: "key" });

  if (error) {
    if (error.code === "PGRST205" || /app_state/.test(error.message)) {
      console.error(
        "\nTable public.app_state not found.\n" +
          "Run supabase/schema.sql in the Supabase Dashboard -> SQL Editor first,\n" +
          "then re-run: npm run seed:supabase"
      );
    } else {
      console.error("Seed failed:", error.message);
    }
    process.exit(1);
  }

  for (const r of rows) console.log(`  ✓ ${r.key}`);
  console.log(`\nDone. Seeded ${rows.length} documents.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
