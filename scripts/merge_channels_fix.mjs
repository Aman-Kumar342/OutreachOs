// Merge channels-fix workflow output into state/inspo-posts.json.
//   node --env-file=.env.local scripts/merge_channels_fix.mjs <output-file>
import fs from "node:fs";
import path from "node:path";
import { pushState } from "./lib/week.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const src = process.argv[2];
if (!src) { console.error("usage: merge_channels_fix.mjs <output-file>"); process.exit(1); }

const raw = JSON.parse(fs.readFileSync(src, "utf8"));
const result = raw.result ?? raw;
if (!result.salesNav || !result.jobApp) {
  console.error("missing salesNav/jobApp in output");
  process.exit(1);
}

const p = path.join(ROOT, "state", "inspo-posts.json");
const inspo = JSON.parse(fs.readFileSync(p, "utf8"));
inspo.channels = { salesNav: result.salesNav, jobApp: result.jobApp };
fs.writeFileSync(p, JSON.stringify(inspo, null, 2));
console.log(`merged updated channels into ${p}`);
await pushState("inspo-posts", inspo);

console.log("\nverdicts:");
console.log("  sales-nav:", JSON.stringify(result.verdicts?.salesNav));
console.log("  contractor:", JSON.stringify(result.verdicts?.jobApp));
console.log(`\nsales-nav saved searches: ${inspo.channels.salesNav.savedSearches.length}`);
console.log(`contractor target titles: ${inspo.channels.jobApp.targetJobTitles.length}`);
console.log(`contractor proposal templates: ${inspo.channels.jobApp.proposalTemplateMultiAgent ? 2 : 1}`);
