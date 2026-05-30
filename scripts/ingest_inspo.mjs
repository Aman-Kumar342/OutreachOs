// Ingest the inspo-posts workflow output into state + Supabase.
//
//   node --env-file=.env.local scripts/ingest_inspo.mjs <workflow-output-file>
//
// Pulls the `result` field from the workflow JSON, stamps generatedAt with
// today's date, writes state/inspo-posts.json, and pushes to app_state.

import fs from "node:fs";
import path from "node:path";
import { pushState } from "./lib/week.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const src = process.argv[2];
if (!src) { console.error("usage: ingest_inspo.mjs <workflow-output-file>"); process.exit(1); }

const raw = JSON.parse(fs.readFileSync(src, "utf8"));
const result = raw.result ?? raw;
if (!result.posts || !Array.isArray(result.posts)) {
  console.error("output has no posts array");
  process.exit(1);
}

const today = new Date().toISOString().slice(0, 10);
result.generatedAt = today;

const out = path.join(ROOT, "state", "inspo-posts.json");
fs.writeFileSync(out, JSON.stringify(result, null, 2));
console.log(`wrote ${out}`);

await pushState("inspo-posts", result);

// Summary
const byArch = {};
for (const p of result.posts) {
  const k = p.archetypeLabel || p.archetype || "?";
  byArch[k] = (byArch[k] || 0) + 1;
}
console.log("\n=== summary ===");
console.log("total posts:", result.posts.length);
console.log("by archetype:", JSON.stringify(byArch, null, 1));
console.log("with proofRef:", result.posts.filter((p) => p.proofRef).length);
console.log("verified:", result.posts.filter((p) => p.verified).length);
console.log("sales-nav searches:", result.channels?.salesNav?.savedSearches?.length ?? 0);
console.log("contractor target titles:", result.channels?.jobApp?.targetJobTitles?.length ?? 0);
