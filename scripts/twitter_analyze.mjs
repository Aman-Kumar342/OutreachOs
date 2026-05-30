// Step 0 Discovery, X analysis layer.
// Reads raw tweets, attributes by author, computes per-creator engagement
// baseline + outliers, hooks, topic words, hashtags, cadence, growth trend.
// Engagement = likes + retweets + replies + quotes + bookmarks (views tracked
// separately as reach). Keeps verbatim tweet text.
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const raw = JSON.parse(fs.readFileSync(path.join(ROOT, "state/twitter-raw/all-tweets.json"), "utf8"));
const list = JSON.parse(fs.readFileSync(path.join(ROOT, "state/twitter-scrape-list.json"), "utf8"));
const meta = Object.fromEntries(list.scrapeHandles.map((r) => [r.handle.toLowerCase(), r]));

const STOP = new Set("the a an and or but if then of to in on for with at by from as is are was were be been being this that these those it its it's i you he she we they them your our their my his her me us do does did doing have has had having will would can could should may might must not no nor so than too very just about into over under out up down off again more most some such only own same other one two get like really thats what when how why who which while because your you our im just dont youre get got make made go going need want know see new now here there".split(/\s+/));

// Topic buckets for "what the niche posts about" — same taxonomy as the X lane
// so the two analyses stay comparable. classifyTopic picks the bucket with the
// most keyword hits; ties fall back to the agency-ops default.
const TOPICS = [
  { label: "Cold Outreach", color: "var(--blue)", kw: ["cold email", "outreach", "deliverability", "open rate", "reply rate", "inbox", "sequence", "domains", "subject line", "follow-up", "follow up", "outbound"] },
  { label: "AI Agents & Automation", color: "var(--accent-strong)", kw: ["agent", "automation", "workflow", "llm", "claude", "gpt", "rag", "prompt", "n8n", "zapier", "scrape", "enrichment", "ai sdr"] },
  { label: "Agency Growth & Ops", color: "var(--positive)", kw: ["mrr", "retainer", "churn", "clients", "agency", "hiring", "delivery", "capacity", "scale", "ops", "onboard"] },
  { label: "Offers & Positioning", color: "var(--amber)", kw: ["offer", "niche", "positioning", "pricing", "productize", "guarantee", "icp", "value prop", "package"] },
  { label: "Sales & Closing", color: "var(--red)", kw: ["close", "demo", "discovery", "proposal", "pipeline", "deal", "booked", "objection", "quota"] },
  { label: "Personal Brand & Content", color: "var(--text-faint, #888)", kw: ["build in public", "audience", "content", "thread", "followers", "ghostwriting", "personal brand"] },
];
const TOPIC_COLOR = Object.fromEntries(TOPICS.map((t) => [t.label, t.color]));
function classifyTopic(text) {
  const low = (text || "").toLowerCase();
  let best = "Agency Growth & Ops", bestScore = 0;
  for (const t of TOPICS) {
    let s = 0;
    for (const k of t.kw) if (low.includes(k)) s += 1;
    if (s > bestScore) { bestScore = s; best = t.label; }
  }
  return best;
}
function topicMixFor(posts) {
  const by = {};
  for (const p of posts) { by[p.topic] ??= { posts: 0, eng: 0 }; by[p.topic].posts += 1; by[p.topic].eng += p.total; }
  const total = posts.length || 1;
  return TOPICS.filter((t) => by[t.label]).map((t) => ({
    topic: t.label, posts: by[t.label].posts, pct: Math.round((by[t.label].posts / total) * 100),
    avgEngagement: Math.round(by[t.label].eng / by[t.label].posts), color: TOPIC_COLOR[t.label],
  })).sort((a, b) => b.posts - a.posts);
}

const median = (a) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); };
const firstLine = (t) => (t.split("\n").map((l) => l.trim()).find((l) => l.length > 0) || "").slice(0, 160);
const ts = (s) => { const d = new Date(s); return isNaN(d) ? 0 : d.getTime(); };

// Group by author handle.
const groups = {};
for (const t of raw) {
  const h = (t.author && t.author.userName || "").toLowerCase();
  if (!h) continue;
  if (t.isRetweet || t.retweeted_tweet) continue; // originals + quotes only
  const eng = (t.likeCount || 0) + (t.retweetCount || 0) + (t.replyCount || 0) + (t.quoteCount || 0) + (t.bookmarkCount || 0);
  (groups[h] ||= { handle: h, author: t.author, posts: [] }).posts.push({
    id: t.id,
    url: t.url || t.twitterUrl,
    text: (t.text || "").trim(),
    isReply: !!t.isReply,
    date: t.createdAt,
    ts: ts(t.createdAt),
    likes: t.likeCount || 0,
    retweets: t.retweetCount || 0,
    replies: t.replyCount || 0,
    quotes: t.quoteCount || 0,
    bookmarks: t.bookmarkCount || 0,
    views: t.viewCount || 0,
    total: eng,
  });
}

const analysis = [];
const postsOut = [];

for (const g of Object.values(groups)) {
  const m = meta[g.handle] || {};
  const posts = g.posts.filter((p) => p.text && !p.isReply);
  if (!posts.length) continue;
  const totals = posts.map((p) => p.total);
  const med = median(totals);
  const mean = Math.round(totals.reduce((a, b) => a + b, 0) / totals.length);
  const mx = Math.max(...totals);
  const viewsMed = median(posts.map((p) => p.views));

  const threshold = Math.max(med * 2.5, mean * 1.5, 1);
  for (const p of posts) { p.isOutlier = p.total >= threshold && p.total > med; p.topic = classifyTopic(p.text); }

  const byDate = [...posts].sort((a, b) => (a.ts || 0) - (b.ts || 0));
  const third = Math.max(1, Math.floor(byDate.length / 3));
  const oldAvg = Math.round(byDate.slice(0, third).reduce((a, b) => a + b.total, 0) / third);
  const newAvg = Math.round(byDate.slice(-third).reduce((a, b) => a + b.total, 0) / third);
  const trend = oldAvg ? +(newAvg / oldAvg).toFixed(2) : null;

  const dates = byDate.map((p) => p.ts).filter(Boolean);
  const spanDays = dates.length > 1 ? (dates[dates.length - 1] - dates[0]) / 86400000 : 0;
  const perWeek = spanDays > 0 ? +((posts.length / spanDays) * 7).toFixed(1) : null;

  const tags = {}, words = {};
  for (const p of posts) {
    for (const mm of p.text.matchAll(/#(\w+)/g)) tags[mm[1].toLowerCase()] = (tags[mm[1].toLowerCase()] || 0) + 1;
    for (const w of p.text.toLowerCase().replace(/[#@]/g, "").match(/[a-z][a-z'-]{2,}/g) || []) if (!STOP.has(w)) words[w] = (words[w] || 0) + 1;
  }
  const topTags = Object.entries(tags).sort((a, b) => b[1] - a[1]).slice(0, 12);
  const topWords = Object.entries(words).sort((a, b) => b[1] - a[1]).slice(0, 25);

  const ranked = [...posts].sort((a, b) => b.total - a.total);
  const topPosts = ranked.slice(0, 5).map((p) => ({ url: p.url, date: p.date, likes: p.likes, retweets: p.retweets, replies: p.replies, quotes: p.quotes, bookmarks: p.bookmarks, views: p.views, total: p.total, isOutlier: !!p.isOutlier, text: p.text }));
  const hooks = ranked.slice(0, 12).map((p) => ({ hook: firstLine(p.text), total: p.total, isOutlier: !!p.isOutlier }));

  analysis.push({
    handle: g.handle,
    name: m.name || (g.author && g.author.name) || g.handle,
    category: m.category || "uncategorized",
    headline: (g.author && g.author.description) || m.positioning || null,
    profileUrl: `https://x.com/${g.author ? g.author.userName : g.handle}`,
    followers: g.author && g.author.followers || null,
    postsCollected: g.posts.length,
    originalCount: posts.length,
    engagement: { median: med, mean, max: mx },
    viewsMedian: viewsMed,
    outlierThreshold: Math.round(threshold),
    outlierCount: posts.filter((p) => p.isOutlier).length,
    growth: { oldAvg, newAvg, trendMultiple: trend, rising: trend !== null && trend >= 1.3 },
    cadencePerWeek: perWeek,
    dateRange: byDate.length ? { from: byDate[0].date, to: byDate[byDate.length - 1].date } : null,
    topHashtags: topTags,
    topWords,
    topicMix: topicMixFor(posts),
    hooks,
    topPosts,
  });
  postsOut.push({ handle: g.handle, name: m.name || g.handle, posts: ranked });
}

analysis.sort((a, b) => b.engagement.median - a.engagement.median);

// Aggregate topic mix across the whole peer set (all original posts).
const aggMix = topicMixFor(postsOut.flatMap((c) => c.posts.filter((p) => p.text && !p.isReply)));

fs.writeFileSync(path.join(ROOT, "state/twitter-analysis.json"), JSON.stringify({
  generatedAt: "2026-06-18",
  source: "apify kaitoeasyapi tweet scraper",
  totalTweets: raw.length,
  creatorCount: analysis.length,
  costUsd: 0.51,
  note: "Verbatim tweets, originals + quotes (replies excluded). Outlier = tweet beating 2.5x that creator's own median engagement. Engagement = likes+retweets+replies+quotes+bookmarks; views tracked separately as reach.",
  topicMix: aggMix,
  creators: analysis,
}, null, 2));
fs.writeFileSync(path.join(ROOT, "state/twitter-posts.json"), JSON.stringify({ generatedAt: "2026-06-18", creators: postsOut }, null, 2));

console.log("creators:", analysis.length);
for (const c of analysis.slice(0, 20)) console.log(`  ${c.name.slice(0, 20).padEnd(21)} @${c.handle.slice(0, 16).padEnd(16)} orig=${c.originalCount} med=${c.engagement.median} max=${c.engagement.max} out=${c.outlierCount} rise=${c.growth.rising} /wk=${c.cadencePerWeek}`);
console.log("wrote state/twitter-analysis.json + state/twitter-posts.json");
