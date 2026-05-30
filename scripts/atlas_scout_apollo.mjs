// CLI: PAID Apollo sourcing — find ICP-shaped BUYERS (B2B SaaS, 5-60 employees,
// in-geo) for a niche via Apify Apollo and MERGE them into the candidate pool the
// Claude qualifier reads. This is the paid counterpart to atlas_scout.mjs (free).
// No-ops gracefully if the Apify key / Apollo actor aren't configured yet.
//
//   node --env-file=.env.local scripts/atlas_scout_apollo.mjs "<niche>" [maxItems]
//
// Run AFTER atlas_scout.mjs (same niche) so Apollo buyers join the free-scout pool.

import { createClient } from "@supabase/supabase-js";

const niche = (process.argv[2] ?? "").trim();
const maxItems = Number(process.argv[3]) || 25;
if (!niche) { console.error('usage: atlas_scout_apollo.mjs "<niche>" [maxItems]'); process.exit(1); }

const API = process.env.ATLAS_API_URL;
if (!API) { console.error("ATLAS_API_URL not set — is Atlas running?"); process.exit(1); }

async function token() {
  const supa = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const { data, error } = await supa.auth.signInWithPassword({ email: process.env.ATLAS_USER_EMAIL, password: process.env.ATLAS_USER_PASSWORD });
  if (error) throw new Error(`Atlas auth failed: ${error.message}`);
  return data.session.access_token;
}

try {
  const T = await token();
  const res = await fetch(`${API}/api/v1/leadgen/source-apollo`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${T}` },
    body: JSON.stringify({ niche, maxItems }),
    signal: AbortSignal.timeout(300_000),
  });
  const text = await res.text();
  const json = text ? JSON.parse(text) : {};
  if (!res.ok) throw new Error(`Atlas /source-apollo → ${res.status}: ${json?.message ?? text}`);
  const d = json.data ?? json;
  if (d.skipped) {
    console.log(`[apollo] skipped (${d.skipped}) — this is expected until the Apify key + an 'apollo' actor are configured. Pool unchanged (${d.total}).`);
  } else {
    console.log(`[apollo] +${d.added} ICP-buyer candidates merged · pool now ${d.total}`);
    console.log(`[apollo] next: node scripts/atlas_candidates.mjs`);
  }
  process.exit(0);
} catch (e) {
  console.error(`[apollo] failed: ${e.message}`);
  process.exit(1);
}
