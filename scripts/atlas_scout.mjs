// CLI: run Atlas's free lead-gen scouts for a niche. Atlas sources candidates
// (GitHub/HN/YC/Product Hunt/funding-RSS) over plain fetch — NO paid Apify — and
// writes them to the shared app_state['lead-candidates'] doc. The Claude Code
// qualifier then reads them (scripts/atlas_candidates.mjs) and tiers them.
//
//   node --env-file=.env.local scripts/atlas_scout.mjs "<niche>"
//
// Needs ATLAS_API_URL + ATLAS_USER_EMAIL/PASSWORD + NEXT_PUBLIC_SUPABASE_URL/ANON_KEY.

import { createClient } from "@supabase/supabase-js";

const niche = process.argv.slice(2).join(" ").trim();
if (!niche) {
  console.error('usage: atlas_scout.mjs "<niche>"');
  process.exit(1);
}

const API = process.env.ATLAS_API_URL;
if (!API) { console.error("ATLAS_API_URL not set — is Atlas running and configured?"); process.exit(1); }

async function token() {
  const supa = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    auth: { persistSession: false },
  });
  const { data, error } = await supa.auth.signInWithPassword({
    email: process.env.ATLAS_USER_EMAIL,
    password: process.env.ATLAS_USER_PASSWORD,
  });
  if (error) throw new Error(`Atlas auth failed: ${error.message}`);
  return data.session.access_token;
}

try {
  const T = await token();
  const res = await fetch(`${API}/api/v1/scout`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${T}` },
    body: JSON.stringify({ niche }),
    signal: AbortSignal.timeout(180_000), // scouts (esp. the YC dump) can take ~30s
  });
  const text = await res.text();
  const json = text ? JSON.parse(text) : {};
  if (!res.ok) throw new Error(`Atlas /scout → ${res.status}: ${json?.message ?? text}`);
  const d = json.data ?? json;
  console.log(`[scout] "${d.niche}" → ${d.count} candidates`);
  console.log(`[scout] ran: ${(d.ranSources ?? []).join(", ") || "none"}`);
  if ((d.skippedSources ?? []).length) console.log(`[scout] skipped (unconfigured/failed): ${d.skippedSources.join(", ")}`);
  console.log(`[scout] per-source: ${JSON.stringify(d.perSource ?? {})}`);
  console.log(`[scout] candidates written to app_state['lead-candidates']. Next: node scripts/atlas_candidates.mjs`);
  process.exit(0);
} catch (e) {
  console.error(`[scout] failed: ${e.message}`);
  process.exit(1);
}
