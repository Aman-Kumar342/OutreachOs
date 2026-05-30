// Step 0 Discovery, X/Twitter lane scraper.
// Pulls original tweets (verbatim + engagement + date) for the approved handle
// set via the kaito tweet scraper on Apify. Async run + poll + dataset fetch.
// Usage: node scripts/twitter_scrape.mjs [maxPerHandle]
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const TOKEN = fs.readFileSync(path.join(ROOT, ".secrets/apify.token"), "utf8").trim();
const ACTOR = "kaitoeasyapi~twitter-x-data-tweet-scraper-pay-per-result-cheapest";
const MAX = Number(process.argv[2] || 40);

const list = JSON.parse(fs.readFileSync(path.join(ROOT, "state/twitter-scrape-list.json"), "utf8"));
const handles = list.scrapeHandles.map((r) => r.handle);
// -filter:replies => original tweets + quote tweets, no replies.
const searchTerms = handles.map((h) => `from:${h} -filter:replies`);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  console.log(`Starting tweet scrape: ${handles.length} handles x up to ${MAX} ...`);
  const startRes = await fetch(`https://api.apify.com/v2/acts/${ACTOR}/runs?token=${TOKEN}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ searchTerms, maxItems: MAX, queryType: "Latest", lang: "en" }),
  });
  const startJson = await startRes.json();
  const runId = startJson.data.id;
  const datasetId = startJson.data.defaultDatasetId;
  console.log(`runId=${runId} dataset=${datasetId}`);

  let status = "RUNNING";
  for (let i = 0; i < 180; i++) {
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
  const out = path.join(ROOT, "state/twitter-raw/all-tweets.json");
  fs.writeFileSync(out, JSON.stringify(items, null, 2));
  console.log(`Wrote ${items.length} tweets to ${out}`);

  const byAuthor = {};
  for (const t of items) {
    const a = (t.author && t.author.userName) || "?";
    byAuthor[a] = (byAuthor[a] || 0) + 1;
  }
  const got = Object.keys(byAuthor).length;
  console.log(`authors with tweets: ${got}/${handles.length}`);
  const missing = handles.filter((h) => !Object.keys(byAuthor).some((a) => a.toLowerCase() === h.toLowerCase()));
  if (missing.length) console.log("no tweets for:", missing.join(", "));
}

main().catch((e) => { console.error("FATAL", e); process.exit(1); });
