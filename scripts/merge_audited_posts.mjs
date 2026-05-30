// Merge audited post rewrites into state/inspo-posts.json.
//
//   node --env-file=.env.local scripts/merge_audited_posts.mjs <audit-output-file>
//
// The audit workflow returned a mergedPosts array (clean originals + verified
// rewrites). We overwrite posts[] with that, preserve everything else, and
// push to Supabase.

import fs from "node:fs";
import path from "node:path";
import { pushState } from "./lib/week.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const src = process.argv[2];
if (!src) { console.error("usage: merge_audited_posts.mjs <output-file>"); process.exit(1); }

const raw = JSON.parse(fs.readFileSync(src, "utf8"));
const result = raw.result ?? raw;
if (!result.mergedPosts || !Array.isArray(result.mergedPosts)) {
  console.error("missing mergedPosts in audit output");
  process.exit(1);
}

const inspoPath = path.join(ROOT, "state", "inspo-posts.json");
const current = JSON.parse(fs.readFileSync(inspoPath, "utf8"));
const updated = { ...current, posts: result.mergedPosts };
fs.writeFileSync(inspoPath, JSON.stringify(updated, null, 2));
console.log(`merged ${result.mergedPosts.length} posts into ${inspoPath}`);

await pushState("inspo-posts", updated);

// Summary
const proofDist = {};
for (const p of updated.posts) proofDist[String(p.proofRef)] = (proofDist[String(p.proofRef)] || 0) + 1;
console.log("\nproofRef distribution (all valid):");
console.log(JSON.stringify(proofDist, null, 1));
console.log(`\naudit summary:`);
console.log(`  clean originals: ${result.audit.clean}`);
console.log(`  rewritten: ${result.audit.rewritten}`);
console.log(`  rewrites passed re-verify: ${result.audit.rewritePassed}`);
console.log(`  failures by lens: ${JSON.stringify(result.audit.failuresByLens)}`);
