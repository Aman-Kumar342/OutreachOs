// X / Twitter lane — analysis layer.
// Reads scraped tweets, attributes by author, computes per-creator engagement
// baseline + outliers, hooks, hashtags, topic words, topic mix, cadence, growth.
// Keeps verbatim text. Writes x-analysis.json + x-posts.json + x-swipe-file.json.
//
//   node scripts/x_analyze.mjs
//
// Field mapping is defensive: the apidojo tweet-scraper output shape varies, so
// each metric falls back across the known field names.

import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const RAW = path.join(ROOT, "state/x-raw/all-tweets.json");
if (!fs.existsSync(RAW)) {
  console.error("Missing state/x-raw/all-tweets.json. Run: node scripts/x_scrape.mjs first.");
  process.exit(1);
}
const raw = JSON.parse(fs.readFileSync(RAW, "utf8"));
const GEN = new Date().toISOString().slice(0, 10);

const TOPICS = [
  { label: "Cold Outreach", color: "var(--blue)", kw: ["cold email", "outreach", "deliverability", "open rate", "reply rate", "inbox", "sequence", "domains", "subject line", "follow-up", "follow up", "outbound"] },
  { label: "AI Agents & Automation", color: "var(--accent-strong)", kw: ["agent", "automation", "workflow", "llm", "claude", "gpt", "rag", "prompt", "n8n", "zapier", "scrape", "enrichment", "ai sdr"] },
  { label: "Agency Growth & Ops", color: "var(--positive)", kw: ["mrr", "retainer", "churn", "clients", "agency", "hiring", "delivery", "capacity", "scale", "ops", "onboard"] },
  { label: "Offers & Positioning", color: "var(--amber)", kw: ["offer", "niche", "positioning", "pricing", "productize", "guarantee", "icp", "value prop", "package"] },
  { label: "Sales & Closing", color: "var(--red)", kw: ["close", "demo", "discovery", "proposal", "pipeline", "deal", "booked", "objection", "quota"] },
  { label: "Personal Brand & Content", color: "var(--text-faint, #888)", kw: ["build in public", "audience", "content", "thread", "followers", "ghostwriting", "personal brand"] },
];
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
const COLOR = Object.fromEntries(TOPICS.map((t) => [t.label, t.color]));

const STOP = new Set("the a an and or but if then of to in on for with at by from as is are was were be been being this that these those it its i you he she we they them your our their me us do does did doing have has had will would can could should not no so than too very just about into over out up one get like really what when how why who which while because more most some such only same other don't can't i'm we're you're they're got make made go it's".split(/\s+/));

const median = (arr) => {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
};
const round = (n) => Math.round(n);
const firstLine = (t) => ((t || "").split("\n").map((l) => l.trim()).find((l) => l.length > 0) || "").slice(0, 160);

// ---- defensive field mapping ---------------------------------------------
const num = (...vals) => { for (const v of vals) if (typeof v === "number") return v; return 0; };
function authorOf(tw) {
  const a = tw.author || tw.user || {};
  return { handle: (a.userName || a.screen_name || a.username || tw.username || "").toLowerCase(), name: a.name || a.userName || "", bio: a.description || a.bio || null, followers: num(a.followers, a.followersCount, a.followers_count), verified: !!(a.isVerified || a.verified || a.isBlueVerified) };
}
function textOf(tw) { return (tw.text || tw.fullText || tw.full_text || tw.content || "").trim(); }
function tsOf(tw) {
  const d = tw.createdAt || tw.created_at || tw.date || tw.timestamp;
  const t = d ? Date.parse(d) : NaN;
  return Number.isFinite(t) ? t : 0;
}
const isRetweet = (tw) => !!(tw.isRetweet || tw.retweeted || (tw.type === "retweet"));

// ---- group by author ------------------------------------------------------
const byHandle = {};
for (const tw of raw) {
  const a = authorOf(tw);
  if (!a.handle) continue;
  byHandle[a.handle] ??= { ...a, slug: a.handle, posts: [] };
  const likes = num(tw.likeCount, tw.favoriteCount, tw.favorite_count, tw.likes);
  const replies = num(tw.replyCount, tw.reply_count, tw.replies);
  const reposts = num(tw.retweetCount, tw.retweet_count, tw.reposts);
  const bookmarks = num(tw.bookmarkCount, tw.bookmark_count, tw.bookmarks);
  const views = num(tw.viewCount, tw.view_count, tw.views);
  const content = textOf(tw);
  byHandle[a.handle].posts.push({
    id: String(tw.id || tw.id_str || `${a.handle}-${byHandle[a.handle].posts.length + 1}`),
    url: tw.url || tw.twitterUrl || `https://x.com/${a.handle}/status/${tw.id || ""}`,
    type: isRetweet(tw) ? "retweet" : (content.includes("🧵") ? "thread" : "tweet"),
    isOriginal: !isRetweet(tw),
    isThread: content.includes("🧵"),
    date: new Date(tsOf(tw) || Date.now()).toISOString().slice(0, 10),
    ts: tsOf(tw),
    content,
    likes, replies, reposts, bookmarks, views,
    total: likes + replies + reposts + bookmarks,
    topic: classifyTopic(content),
  });
}

function topicMixFor(posts) {
  const by = {};
  for (const p of posts) { by[p.topic] ??= { posts: 0, eng: 0 }; by[p.topic].posts += 1; by[p.topic].eng += p.total; }
  const total = posts.length || 1;
  return TOPICS.filter((t) => by[t.label]).map((t) => ({
    topic: t.label, posts: by[t.label].posts, pct: round((by[t.label].posts / total) * 100),
    avgEngagement: round(by[t.label].eng / by[t.label].posts), color: COLOR[t.label],
  })).sort((a, b) => b.posts - a.posts);
}

const creatorsOut = [], postsOut = [], allOutliers = [], skipped = [];

for (const c of Object.values(byHandle)) {
  const originals = c.posts.filter((p) => p.isOriginal && p.content);
  if (originals.length < 3) { skipped.push({ slug: c.slug, reason: `only ${originals.length} original tweets captured` }); continue; }
  const totals = originals.map((p) => p.total);
  const med = median(totals);
  const mean = round(totals.reduce((a, b) => a + b, 0) / totals.length);
  const mx = Math.max(...totals);
  const threshold = Math.max(med * 2.5, mean * 1.5, 1);
  for (const p of originals) p.isOutlier = p.total >= threshold && p.total > med;

  const byDate = [...originals].sort((a, b) => a.ts - b.ts);
  const third = Math.max(1, Math.floor(byDate.length / 3));
  const oldAvg = round(byDate.slice(0, third).reduce((a, b) => a + b.total, 0) / third);
  const newAvg = round(byDate.slice(-third).reduce((a, b) => a + b.total, 0) / third);
  const trend = oldAvg ? +(newAvg / oldAvg).toFixed(2) : null;
  const spanDays = byDate.length > 1 ? (byDate[byDate.length - 1].ts - byDate[0].ts) / 86400000 : 0;
  const perWeek = spanDays > 0 ? +((originals.length / spanDays) * 7).toFixed(1) : null;

  const tags = {}, words = {};
  for (const p of originals) {
    for (const m of p.content.matchAll(/#(\w+)/g)) tags[m[1].toLowerCase()] = (tags[m[1].toLowerCase()] || 0) + 1;
    for (const w of p.content.toLowerCase().replace(/[#@]/g, "").match(/[a-z][a-z'-]{2,}/g) || []) if (!STOP.has(w)) words[w] = (words[w] || 0) + 1;
  }
  const ranked = [...originals].sort((a, b) => b.total - a.total);

  creatorsOut.push({
    slug: c.slug, handle: `@${c.slug}`, name: c.name || c.slug, bio: c.bio,
    profileUrl: `https://x.com/${c.slug}`, followers: c.followers, verified: c.verified,
    postsCollected: c.posts.length, originalCount: originals.length, repostCount: c.posts.length - originals.length,
    engagement: { median: med, mean, max: mx }, outlierThreshold: round(threshold),
    outlierCount: originals.filter((p) => p.isOutlier).length,
    growth: { oldAvg, newAvg, trendMultiple: trend, rising: trend !== null && trend >= 1.3 },
    cadencePerWeek: perWeek,
    dateRange: byDate.length ? { from: byDate[0].date, to: byDate[byDate.length - 1].date } : null,
    topHashtags: Object.entries(tags).sort((a, b) => b[1] - a[1]).slice(0, 10),
    topWords: Object.entries(words).sort((a, b) => b[1] - a[1]).slice(0, 22),
    topicMix: topicMixFor(originals),
    hooks: ranked.slice(0, 10).map((p) => ({ hook: firstLine(p.content), total: p.total, isOutlier: !!p.isOutlier })),
    topPosts: ranked.slice(0, 5),
  });
  postsOut.push({ slug: c.slug, handle: `@${c.slug}`, name: c.name || c.slug, posts: ranked });
  for (const p of originals) if (p.isOutlier) allOutliers.push({ creator: c.name || c.slug, handle: `@${c.slug}`, slug: c.slug, post: p, median: med });
}

creatorsOut.sort((a, b) => b.engagement.median - a.engagement.median);
const aggMix = topicMixFor(postsOut.flatMap((c) => c.posts.filter((p) => p.isOriginal)));

// swipe file
const ARCHETYPES = {
  contrarian: { label: "Contrarian", why: "Names a belief the audience holds, then flips it.", adaptForUs: "Open with the outreach myth our buyers believe, then counter with our signal-based proof." },
  proofdrop: { label: "Proof Drop", why: "Leads with a concrete result/number.", adaptForUs: "Lead with a real proof-library number — never one we can't defend." },
  listicle: { label: "Ranked List", why: "Numbered, skimmable, screenshot-friendly.", adaptForUs: "Rank the buying signals or outreach steps we actually use." },
  teardown: { label: "Build-in-Public Teardown", why: "Shows the exact architecture/process.", adaptForUs: "Show our agent architecture at a checkpoint level — honest about the human-in-the-loop." },
};
function archetypeFor(text) {
  const low = text.toLowerCase();
  if (/^\d|ranked|signals that|steps|\b1\.\s/.test(text)) return "listicle";
  if (/here's the|architecture|breakdown|🧵|replaced|built a/.test(low)) return "teardown";
  if (/myth|not dead|hot take|everyone|stop |nobody/.test(low)) return "contrarian";
  return "proofdrop";
}
allOutliers.sort((a, b) => b.post.total - a.post.total);
const entries = allOutliers.map((o, i) => ({
  rank: i + 1, creator: o.creator, handle: o.handle, slug: o.slug, archetype: archetypeFor(o.post.content),
  hook: firstLine(o.post.content), total: o.post.total, likes: o.post.likes, replies: o.post.replies, reposts: o.post.reposts,
  multipleOfMedian: o.median ? +(o.post.total / o.median).toFixed(1) : null, date: o.post.date, url: o.post.url, content: o.post.content,
}));
const archCounts = {};
for (const e of entries) archCounts[e.archetype] = (archCounts[e.archetype] || 0) + 1;

const W = (rel, obj) => { fs.writeFileSync(path.join(ROOT, rel), JSON.stringify(obj, null, 2)); console.log("  wrote", rel); };
W("state/x-analysis.json", {
  generatedAt: GEN, source: "apify apidojo~tweet-scraper", totalPosts: raw.length, creatorCount: creatorsOut.length,
  costUsd: 0, isSampleData: false,
  note: "Verbatim tweets. Outlier = original post beating 2.5x that creator's own median engagement (likes+replies+reposts+bookmarks).",
  skipped, topicMix: aggMix, creators: creatorsOut,
});
W("state/x-posts.json", { generatedAt: GEN, isSampleData: false, creators: postsOut });
W("state/x-swipe-file.json", {
  generatedAt: GEN, isSampleData: false, note: "Every outlier ranked, classified by hook archetype.",
  totalOutliers: entries.length, byArchetype: Object.entries(archCounts).sort((a, b) => b[1] - a[1]), archetypes: ARCHETYPES, entries,
});
console.log(`X analysis: ${creatorsOut.length} creators, ${raw.length} raw tweets, ${entries.length} outliers. Next: node scripts/x_generate.mjs`);
