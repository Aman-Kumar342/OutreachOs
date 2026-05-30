// CLI: run LinkedIn discovery for a niche via Atlas → people candidates land in the
// shared app_state['lead-candidates'] pool, to be tiered by the Claude qualifier
// (same flow as atlas_scout.mjs, but the LinkedIn channel).
//
//   node --env-file=.env.local scripts/linkedin_scout.mjs "<niche>" [--titles "VP Engineering,CTO"] [--location "United States"] [--network second]
//
// Requires the linkedin-cli session owner running + logged in (see linkedin_doctor.mjs).

import { createClient } from "@supabase/supabase-js";

const args = process.argv.slice(2);
const niche = args.filter((a) => !a.startsWith("--") && args[args.indexOf(a) - 1]?.startsWith("--") !== true).join(" ").trim()
  || args.find((a) => !a.startsWith("--")) || "";
function flag(name) { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; }

if (!niche) { console.error('usage: linkedin_scout.mjs "<niche>" [--titles "A,B"] [--location "X"] [--network first|second|third]'); process.exit(1); }

const API = process.env.ATLAS_API_URL;
if (!API) { console.error("ATLAS_API_URL not set — is Atlas running?"); process.exit(1); }

const payload = {
  niche,
  titles: flag("titles") ? flag("titles").split(",").map((s) => s.trim()).filter(Boolean) : undefined,
  location: flag("location"),
  network: flag("network"),
  maxPages: flag("pages") ? Number(flag("pages")) : undefined,
  enrichLimit: flag("limit") ? Number(flag("limit")) : undefined,
};

async function token() {
  const supa = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const { data, error } = await supa.auth.signInWithPassword({ email: process.env.ATLAS_USER_EMAIL, password: process.env.ATLAS_USER_PASSWORD });
  if (error) throw new Error(`Atlas auth failed: ${error.message}`);
  return data.session.access_token;
}

try {
  const T = await token();
  console.log(`[linkedin] discovering "${niche}"${payload.titles ? ` · titles: ${payload.titles.join(", ")}` : ""}${payload.location ? ` · ${payload.location}` : ""} …`);
  const res = await fetch(`${API}/api/v1/linkedin/scout`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${T}` },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(600_000), // search + bounded profile enrich can take minutes (5-8s/profile)
  });
  const json = await res.json();
  const d = json.data ?? json;
  if (d.skipped) {
    console.log(`[linkedin] skipped: ${d.skipped} — run scripts/linkedin_doctor.mjs to see what's missing.`);
    process.exit(0);
  }
  console.log(`[linkedin] query: "${d.query ?? niche}" → +${d.added} candidates (pool now ${d.total})`);
  console.log(`[linkedin] next: node scripts/atlas_candidates.mjs  then run the leadgen-qualify workflow.`);
  process.exit(0);
} catch (e) {
  console.error(`[linkedin-scout] failed: ${e.message}`);
  process.exit(1);
}
