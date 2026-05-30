// Step 0 Discovery, Reddit analysis layer. Unit = subreddit.
// Per subreddit: engagement baseline (upvotes + comments), outliers, top hooks
// (titles), topic words, and DEMAND-SIGNAL posts (buyers expressing a need we
// solve = potential leads, Reddit's superpower). Keeps verbatim title + body.
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const raw = JSON.parse(fs.readFileSync(path.join(ROOT, "state/reddit-raw/all-posts.json"), "utf8"));
const list = JSON.parse(fs.readFileSync(path.join(ROOT, "state/reddit-scrape-list.json"), "utf8"));
const meta = Object.fromEntries(list.subreddits.map((s) => [("r/" + s.subreddit).toLowerCase(), s]));

const STOP = new Set("the a an and or but if then of to in on for with at by from as is are was were be been being this that these those it its it's i you he she we they them your our their my his her me us do does did doing have has had having will would can could should may might must not no nor so than too very just about into over under out up down off again more most some such only own same other one two get like really thats what when how why who which while because your you our im just dont youre need want know see new now here there has have your you i'm we're it's don't can't".split(/\s+/));

const median = (a) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); };
const firstLine = (t) => (t.split("\n").map((l) => l.trim()).find((l) => l.length > 0) || "").slice(0, 200);
const tms = (v) => { if (!v) return 0; const d = new Date(v); return isNaN(d) ? 0 : d.getTime(); };

// Buyer intent / help-seeking patterns = demand signal (potential lead).
const DEMAND = /\b(looking for|need (someone|a dev|help|to hire|an? )|anyone (know|recommend|use|build|hire)|recommend(ation|ations)?|hir(e|ing)|how (do|to) (i|you|we) (automate|build|scale)|struggling with|stuck on|is there a (tool|way|service)|can someone|willing to pay|quote|budget for|outsourc|freelancer|agency|consultant|our (dev|cto|developer) (left|quit)|falling apart|keeps breaking|too slow|manual(ly)?|can'?t (scale|ship|keep up))\b/i;

const up = (p) => p.upVotes ?? p.score ?? p.ups ?? p.upvotes ?? 0;
const nc = (p) => p.numberOfComments ?? p.numComments ?? p.comments ?? p.num_comments ?? 0;
const txt = (p) => (p.body ?? p.text ?? p.selftext ?? "").toString();

const groups = {};
for (const p of raw) {
  const c = (p.communityName || p.parsedCommunityName || "").toLowerCase();
  if (!c) continue;
  const total = (up(p) || 0) + (nc(p) || 0);
  (groups[c] ||= { key: c, posts: [] }).posts.push({
    id: p.id || p.parsedId || p.url,
    url: p.url,
    title: (p.title || "").trim(),
    body: txt(p).trim(),
    author: p.username || p.author || null,
    upVotes: up(p) || 0,
    comments: nc(p) || 0,
    total,
    created: p.createdAt || p.created || null,
    ts: tms(p.createdAt || p.created),
  });
}

const analysis = [];
const postsOut = [];

for (const g of Object.values(groups)) {
  const m = meta[g.key] || {};
  const posts = g.posts.filter((p) => p.title);
  if (!posts.length) continue;
  const totals = posts.map((p) => p.total);
  const med = median(totals);
  const mean = Math.round(totals.reduce((a, b) => a + b, 0) / totals.length);
  const mx = Math.max(...totals);

  const threshold = Math.max(med * 2.5, mean * 1.5, 1);
  for (const p of posts) {
    p.isOutlier = p.total >= threshold && p.total > med;
    p.isDemandSignal = DEMAND.test(p.title) || DEMAND.test(p.body.slice(0, 500));
  }

  const words = {};
  for (const p of posts) for (const w of (p.title + " " + p.body).toLowerCase().replace(/[#@]/g, "").match(/[a-z][a-z'-]{2,}/g) || []) if (!STOP.has(w)) words[w] = (words[w] || 0) + 1;
  const topWords = Object.entries(words).sort((a, b) => b[1] - a[1]).slice(0, 25);

  const ranked = [...posts].sort((a, b) => b.total - a.total);
  const dates = posts.map((p) => p.ts).filter(Boolean).sort();
  const topPosts = ranked.slice(0, 5).map((p) => ({ url: p.url, title: p.title, author: p.author, upVotes: p.upVotes, comments: p.comments, total: p.total, created: p.created, isOutlier: !!p.isOutlier, isDemandSignal: !!p.isDemandSignal, body: p.body.slice(0, 600) }));
  const hooks = ranked.slice(0, 12).map((p) => ({ hook: firstLine(p.title), total: p.total, isOutlier: !!p.isOutlier }));

  analysis.push({
    subreddit: m.subreddit ? "r/" + m.subreddit : g.key,
    category: m.category || "uncategorized",
    members: m.members || "unknown",
    signals: m.signals || [],
    profileUrl: `https://www.reddit.com/${g.key}/`,
    postsCollected: posts.length,
    engagement: { median: med, mean, max: mx },
    outlierThreshold: Math.round(threshold),
    outlierCount: posts.filter((p) => p.isOutlier).length,
    demandSignalCount: posts.filter((p) => p.isDemandSignal).length,
    dateRange: dates.length ? { from: new Date(dates[0]).toISOString().slice(0, 10), to: new Date(dates[dates.length - 1]).toISOString().slice(0, 10) } : null,
    topWords,
    hooks,
    topPosts,
  });
  postsOut.push({ subreddit: m.subreddit ? "r/" + m.subreddit : g.key, category: m.category || "uncategorized", posts: ranked });
}

analysis.sort((a, b) => b.engagement.median - a.engagement.median);

fs.writeFileSync(path.join(ROOT, "state/reddit-analysis.json"), JSON.stringify({
  generatedAt: "2026-06-18",
  source: "apify trudax reddit-scraper-lite (top/year)",
  totalPosts: raw.length,
  subredditCount: analysis.length,
  totalDemandSignals: analysis.reduce((a, c) => a + c.demandSignalCount, 0),
  note: "Verbatim Reddit posts, top of year per subreddit. Outlier = post beating 2.5x that subreddit's own median engagement (upvotes+comments). Demand-signal = post where someone expresses a need we solve (potential lead).",
  subreddits: analysis,
}, null, 2));
fs.writeFileSync(path.join(ROOT, "state/reddit-posts.json"), JSON.stringify({ generatedAt: "2026-06-18", subreddits: postsOut }, null, 2));

console.log("subreddits:", analysis.length);
for (const c of analysis.slice(0, 20)) console.log(`  ${c.subreddit.padEnd(22)} posts=${c.postsCollected} med=${c.engagement.median} max=${c.engagement.max} out=${c.outlierCount} demand=${c.demandSignalCount}`);
console.log("total demand signals:", analysis.reduce((a, c) => a + c.demandSignalCount, 0));
console.log("wrote state/reddit-analysis.json + state/reddit-posts.json");
