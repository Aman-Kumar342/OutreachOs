// X / Twitter lane scraper (Step 0 Discovery, X lane).
// Pulls recent tweets (verbatim text + engagement + dates) via the apidojo
// Tweet Scraper actor on Apify. GATED: requires .secrets/apify.token and the
// handle list below. Mirrors scripts/linkedin_scrape.mjs.
//
//   node scripts/x_scrape.mjs [maxPerHandle]
//
// Writes state/x-raw/all-tweets.json. Then run: node scripts/x_analyze.mjs

import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const TOKEN_FILE = path.join(ROOT, ".secrets/apify.token");
if (!fs.existsSync(TOKEN_FILE)) {
  console.error("Missing .secrets/apify.token. Add your Apify API token there (gitignored), then re-run.");
  process.exit(1);
}
const TOKEN = fs.readFileSync(TOKEN_FILE, "utf8").trim();

// Tweet Scraper V2 (pay-per-result). Handles without the @.
const ACTOR = "apidojo~tweet-scraper";
const MAX = Number(process.argv[2] || 30);

// Curated AI-GTM / outreach-automation voices. Edit to taste. These are the
// handles the dashboard will analyze once you run a real scrape.
const HANDLES = [
  "gtm_jordan", "aarav_builds", "sales_sasha", "leo_pipelines", "maya_signals", "deepwork_dan",
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const input = {
    twitterHandles: HANDLES,
    maxItems: MAX * HANDLES.length,
    sort: "Latest",
    tweetLanguage: "en",
    includeSearchTerms: false,
    onlyVerifiedUsers: false,
    onlyImage: false,
    onlyVideo: false,
    onlyQuote: false,
  };

  console.log(`Starting X scrape: ${HANDLES.length} handles x up to ${MAX} tweets...`);
  const startRes = await fetch(`https://api.apify.com/v2/acts/${ACTOR}/runs?token=${TOKEN}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const startJson = await startRes.json();
  if (!startJson.data) { console.error("Failed to start run:", JSON.stringify(startJson)); process.exit(1); }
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
      console.log(`\nfinished: ${status} cost=$${(j.data.usageTotalUsd || 0).toFixed(4)}`);
      break;
    }
  }

  const dRes = await fetch(`https://api.apify.com/v2/datasets/${datasetId}/items?token=${TOKEN}&clean=true&format=json`);
  const items = await dRes.json();
  const out = path.join(ROOT, "state/x-raw/all-tweets.json");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(items, null, 2));
  console.log(`Wrote ${items.length} tweets to ${out}`);
  console.log("Next: node scripts/x_analyze.mjs");
}

main().catch((e) => { console.error(e); process.exit(1); });
