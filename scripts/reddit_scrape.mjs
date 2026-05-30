// Step 0 Discovery, Reddit lane scraper.
// Pulls top posts/year per subreddit (title + body + upVotes + numberOfComments
// + date) via practicaltools/apify-reddit-api. Plain subreddit URLs + sort/time
// params (the /top/?t= query is ignored by the actor). Async run + poll + fetch.
// Usage: node scripts/reddit_scrape.mjs [maxPerSub]
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const TOKEN = fs.readFileSync(path.join(ROOT, ".secrets/apify.token"), "utf8").trim();
const ACTOR = "practicaltools~apify-reddit-api";
const MAX = Number(process.argv[2] || 30);

const list = JSON.parse(fs.readFileSync(path.join(ROOT, "state/reddit-scrape-list.json"), "utf8"));
const subs = list.subreddits.map((s) => s.subreddit);
const startUrls = subs.map((s) => ({ url: `https://www.reddit.com/r/${s}/` }));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  console.log(`Starting reddit scrape: ${subs.length} subreddits x up to ${MAX} top/year posts ...`);
  const input = { startUrls, sort: "top", time: "year", maxItems: MAX, skipComments: true, skipCommunity: true, skipUserPosts: true, searchPosts: true };
  const startRes = await fetch(`https://api.apify.com/v2/acts/${ACTOR}/runs?token=${TOKEN}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input),
  });
  const sj = await startRes.json();
  const runId = sj.data.id, datasetId = sj.data.defaultDatasetId;
  console.log(`runId=${runId} dataset=${datasetId}`);

  let status = "RUNNING";
  for (let i = 0; i < 240; i++) {
    await sleep(5000);
    const r = await fetch(`https://api.apify.com/v2/actor-runs/${runId}?token=${TOKEN}`);
    const j = await r.json();
    status = j.data.status;
    process.stdout.write(`  [${i * 5}s] ${status} cost=$${(j.data.usageTotalUsd || 0).toFixed(4)}\r`);
    if (status !== "RUNNING" && status !== "READY") { console.log(`\nfinished: ${status} cost=$${(j.data.usageTotalUsd || 0).toFixed(4)}`); break; }
  }

  const dRes = await fetch(`https://api.apify.com/v2/datasets/${datasetId}/items?token=${TOKEN}&clean=true&format=json`);
  const items = await dRes.json();
  const posts = items.filter((it) => it && it.title && it.communityName && (it.dataType === "post" || it.dataType === undefined));
  fs.writeFileSync(path.join(ROOT, "state/reddit-raw/all-posts.json"), JSON.stringify(posts, null, 2));
  console.log(`Wrote ${posts.length} posts to state/reddit-raw/all-posts.json (of ${items.length} items)`);

  const byC = {};
  for (const p of posts) byC[p.communityName] = (byC[p.communityName] || 0) + 1;
  console.log(`communities: ${Object.keys(byC).length}/${subs.length}`);
  const missing = subs.filter((s) => !Object.keys(byC).some((c) => (c || "").toLowerCase() === ("r/" + s).toLowerCase()));
  if (missing.length) console.log("no posts for:", missing.join(", "));
}

main().catch((e) => { console.error("FATAL", e.message); process.exit(1); });
