// Verify Supabase app_state matches the current local state/*.json exactly.
// Usage: node --env-file=.env.local scripts/verify_supabase.mjs
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const STATE_DIR = join(__dirname, "..", "state");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !anon) { console.error("Missing env"); process.exit(1); }

// Stable stringify so key order / whitespace differences (jsonb normalizes) do not cause false mismatches.
function stable(v) {
  if (Array.isArray(v)) return "[" + v.map(stable).join(",") + "]";
  if (v && typeof v === "object") return "{" + Object.keys(v).sort().map((k) => JSON.stringify(k) + ":" + stable(v[k])).join(",") + "}";
  return JSON.stringify(v);
}

const files = (await readdir(STATE_DIR)).filter((f) => f.endsWith(".json"));
const local = {};
for (const f of files) local[f.replace(/\.json$/, "")] = JSON.parse(await readFile(join(STATE_DIR, f), "utf8"));

const res = await fetch(`${url}/rest/v1/app_state?select=key,data`, { headers: { apikey: anon, Authorization: `Bearer ${anon}` } });
const rows = await res.json();
const remote = Object.fromEntries(rows.map((r) => [r.key, r.data]));

let match = 0, mismatch = [], missing = [], extra = [];
for (const k of Object.keys(local)) {
  if (!(k in remote)) { missing.push(k); continue; }
  if (stable(local[k]) === stable(remote[k])) match++; else mismatch.push(k);
}
for (const k of Object.keys(remote)) if (!(k in local)) extra.push(k);

console.log(`local files:   ${Object.keys(local).length}`);
console.log(`supabase rows: ${Object.keys(remote).length}`);
console.log(`exact match:   ${match}`);
console.log(`mismatched:    ${mismatch.length ? mismatch.join(", ") : "none"}`);
console.log(`missing in supabase: ${missing.length ? missing.join(", ") : "none"}`);
console.log(`in supabase only:    ${extra.length ? extra.join(", ") : "none"}`);
console.log(mismatch.length || missing.length ? "\nNOT fully in sync, re-run: npm run seed:supabase" : "\nAll current local data is in Supabase and identical.");
