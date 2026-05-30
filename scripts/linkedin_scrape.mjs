// Step 0 Discovery, LinkedIn lane scraper.
// Pulls raw posts (verbatim text + engagement + dates) via the harvestapi
// LinkedIn Profile Posts actor on Apify. GATED: only runs the approved set.
// Usage: node scripts/linkedin_scrape.mjs [maxPosts]
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const TOKEN = fs.readFileSync(path.join(ROOT, ".secrets/apify.token"), "utf8").trim();
const ACTOR = "harvestapi~linkedin-profile-posts";
const MAX_POSTS = Number(process.argv[2] || 30);

const TARGETS = [
  "https://www.linkedin.com/in/joonhyeok-ahn/",
  "https://www.linkedin.com/in/diego-sainz-balboa/",
  "https://www.linkedin.com/in/milantahliani/",
  "https://in.linkedin.com/in/dheemanth-hd/",
  "https://www.linkedin.com/in/antonioromero1/",
  "https://www.linkedin.com/in/lasse-flagstad/",
  "https://www.linkedin.com/in/khushpreet-kaur-3b4146229/",
  "https://www.linkedin.com/in/ericlay-virio/",
  "https://www.linkedin.com/in/freddiep/",
  "https://www.linkedin.com/in/nateherkelman/",
  "https://www.linkedin.com/in/gisenberg/",
  "https://www.linkedin.com/in/nicklipetzky/",
  "https://www.linkedin.com/in/aryanmahajaninstig8/",
  "https://www.linkedin.com/in/aryaman-upmanyu-29617b22a/",
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const input = {
    targetUrls: TARGETS,
    maxPosts: MAX_POSTS,
    includeReposts: true,
    includeQuotePosts: true,
    scrapeReactions: false,
    scrapeComments: false,
  };

  console.log(`Starting scrape: ${TARGETS.length} profiles x up to ${MAX_POSTS} posts...`);
  const startRes = await fetch(`https://api.apify.com/v2/acts/${ACTOR}/runs?token=${TOKEN}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const startJson = await startRes.json();
  const runId = startJson.data.id;
  const datasetId = startJson.data.defaultDatasetId;
  console.log(`runId=${runId} dataset=${datasetId}`);

  let status = "RUNNING";
  for (let i = 0; i < 120; i++) {
    await sleep(5000);
    const r = await fetch(`https://api.apify.com/v2/actor-runs/${runId}?token=${TOKEN}`);
    const j = await r.json();
    status = j.data.status;
    process.stdout.write(`  [${i * 5}s] ${status} cost=$${(j.data.usageTotalUsd || 0).toFixed(4)}\r`);
    if (status !== "RUNNING" && status !== "READY") {
      console.log(`\nfinished: ${status} cost=$${(j.data.usageTotalUsd || 0).toFixed(4)} charged=${JSON.stringify(j.data.chargedEventCounts || {})}`);
      break;
    }
  }

  const dRes = await fetch(`https://api.apify.com/v2/datasets/${datasetId}/items?token=${TOKEN}&clean=true&format=json`);
  const items = await dRes.json();
  const out = path.join(ROOT, "state/linkedin-raw/all-posts.json");
  fs.writeFileSync(out, JSON.stringify(items, null, 2));
  console.log(`Wrote ${items.length} posts to ${out}`);

  const byAuthor = {};
  for (const p of items) {
    const a = (p.author && (p.author.name || p.author.publicIdentifier)) || "?";
    byAuthor[a] = (byAuthor[a] || 0) + 1;
  }
  console.log("Posts per author:", JSON.stringify(byAuthor, null, 1));
}

main().catch((e) => { console.error("FATAL", e); process.exit(1); });
