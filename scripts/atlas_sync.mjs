// CLI: pull leads from Atlas (shared Supabase) into OutreachOS app_state.
//
//   npm run sync:atlas
//
// Reads NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY (and optional
// ATLAS_ORG_ID) from .env.local. Run after Atlas discovery to refresh the
// OutreachOS leads grid. See docs/atlas-integration.md.

import { runAtlasSync } from "../lib/atlas/sync.mjs";

try {
  const { count } = await runAtlasSync();
  console.log(`[atlas-sync] synced ${count} lead(s) into app_state["leads"].`);
  if (count === 0) {
    console.log("[atlas-sync] 0 leads — check that Atlas is pointed at the same Supabase, has discovered leads, and ATLAS_ORG_ID (if set) is correct.");
  }
  process.exit(0);
} catch (e) {
  console.error(`[atlas-sync] failed: ${e.message}`);
  process.exit(1);
}
