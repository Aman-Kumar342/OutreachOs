// CLI: check the LinkedIn sidecar status via Atlas — is linkedin-agent-cli installed,
// are creds set, is the session logged in?
//
//   node --env-file=.env.local scripts/linkedin_doctor.mjs

import { createClient } from "@supabase/supabase-js";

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
  const res = await fetch(`${API}/api/v1/linkedin/health`, { headers: { Authorization: `Bearer ${T}` }, signal: AbortSignal.timeout(60_000) });
  const json = await res.json();
  const d = json.data ?? json;
  console.log("[linkedin] sidecar installed:", d.cliInstalled ? "yes" : "NO");
  console.log("[linkedin] credentials set: ", d.creds ? "yes" : "NO");
  console.log("[linkedin] session:         ", d.session, d.loggedIn ? `(logged in as ${d.self?.full_name ?? "?"})` : "(not logged in)");
  console.log("[linkedin] →", d.message);
  if (!d.loggedIn && d.ok) {
    console.log(`[linkedin] start the session owner in a terminal:  linkedin-cli session open --session ${d.session}`);
    console.log(`[linkedin] then authenticate:                       linkedin-cli login --session ${d.session}`);
  }
  process.exit(0);
} catch (e) {
  console.error(`[linkedin-doctor] failed: ${e.message}`);
  process.exit(1);
}
