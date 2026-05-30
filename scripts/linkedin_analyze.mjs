// Step 0 Discovery, LinkedIn analysis layer.
// Reads raw posts, attributes by target, computes per-creator engagement
// baseline + outliers, hooks, hashtags, topic words, cadence, growth trend.
// Keeps verbatim post text. Writes state/linkedin-posts.json + state/linkedin-analysis.json
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const raw = JSON.parse(fs.readFileSync(path.join(ROOT, "state/linkedin-raw/all-posts.json"), "utf8"));

const slugFromUrl = (u) => (u.match(/\/in\/([^/?]+)/) || [])[1] || u;

const STOP = new Set("the a an and or but if then of to in on for with at by from as is are was were be been being this that these those it its it's i you he she we they them your our their my his her me us do does did doing have has had having will would can could should may might must not no nor so than too very just about into over under out up down off again more most some such only own same other do don't can't i'm we're you're they're get got make made go going one two get like really thats what when how why who which while because about your you our".split(/\s+/));

const targets = {};
for (const p of raw) {
  const turl = p.query && p.query.targetUrl;
  if (!turl) continue;
  const tslug = slugFromUrl(turl);
  if (!targets[tslug]) targets[tslug] = { slug: tslug, targetUrl: turl, posts: [], _ids: {} };
  const pid = (p.author && p.author.publicIdentifier || "").toLowerCase();
  if (pid) targets[tslug]._ids[pid] = (targets[tslug]._ids[pid] || 0) + 1;
  const eng = p.engagement || {};
  const total = (eng.likes || 0) + (eng.comments || 0) + (eng.shares || 0);
  targets[tslug].posts.push({
    _pid: pid,
    id: p.id,
    url: p.linkedinUrl,
    type: p.type,
    authorName: (p.author && p.author.name) || null,
    date: p.postedAt && p.postedAt.date,
    ts: p.postedAt && p.postedAt.timestamp,
    content: (p.content || "").trim(),
    likes: eng.likes || 0,
    comments: eng.comments || 0,
    shares: eng.shares || 0,
    total,
  });
}

const median = (arr) => {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
};
const firstLine = (t) => (t.split("\n").map((l) => l.trim()).find((l) => l.length > 0) || "").slice(0, 160);

const analysis = [];
const postsOut = [];
const skipped = [];

for (const t of Object.values(targets)) {
  // owner = the dominant author handle in this target's post set (handles vanity-URL redirects)
  const ranking = Object.entries(t._ids).sort((a, b) => b[1] - a[1]);
  const owner = ranking[0]?.[0] || t.slug.toLowerCase();
  const ownerShare = ranking[0] ? ranking[0][1] / t.posts.length : 0;
  // If no author holds a clear plurality, the feed is reshare-only (no original posts captured).
  if (ownerShare < 0.4) {
    skipped.push({ slug: t.slug, reason: "reshare-only feed, no original posts captured in window", postsCollected: t.posts.length });
    continue;
  }
  for (const p of t.posts) {
    p.isOriginal = p._pid === owner;
    p.sharedFrom = p.isOriginal ? null : p.authorName;
  }
  const originals = t.posts.filter((p) => p.isOriginal && p.content);
  const name = (raw.find((p) => p.author && p.author.publicIdentifier && p.author.publicIdentifier.toLowerCase() === owner) || {}).author;
  const totals = originals.map((p) => p.total);
  const med = median(totals);
  const mx = Math.max(0, ...totals);
  const mean = totals.length ? Math.round(totals.reduce((a, b) => a + b, 0) / totals.length) : 0;

  // outliers: original posts beating 2.5x their own median (floor of 1.5x mean to avoid tiny-median noise)
  const threshold = Math.max(med * 2.5, mean * 1.5, 1);
  for (const p of originals) p.isOutlier = p.total >= threshold && p.total > med;

  // growth trend: newest third avg vs oldest third avg (by date)
  const byDate = [...originals].sort((a, b) => (a.ts || 0) - (b.ts || 0));
  const third = Math.max(1, Math.floor(byDate.length / 3));
  const oldAvg = Math.round(byDate.slice(0, third).reduce((a, b) => a + b.total, 0) / third);
  const newAvg = Math.round(byDate.slice(-third).reduce((a, b) => a + b.total, 0) / third);
  const trend = oldAvg ? +(newAvg / oldAvg).toFixed(2) : null;

  // cadence
  const dates = byDate.map((p) => p.ts).filter(Boolean);
  const spanDays = dates.length > 1 ? (dates[dates.length - 1] - dates[0]) / 86400000 : 0;
  const perWeek = spanDays > 0 ? +((originals.length / spanDays) * 7).toFixed(1) : null;

  // hashtags + topic words
  const tags = {};
  const words = {};
  for (const p of originals) {
    for (const m of p.content.matchAll(/#(\w+)/g)) tags[m[1].toLowerCase()] = (tags[m[1].toLowerCase()] || 0) + 1;
    for (const w of p.content.toLowerCase().replace(/[#@]/g, "").match(/[a-z][a-z'-]{2,}/g) || []) {
      if (!STOP.has(w)) words[w] = (words[w] || 0) + 1;
    }
  }
  const topTags = Object.entries(tags).sort((a, b) => b[1] - a[1]).slice(0, 12);
  const topWords = Object.entries(words).sort((a, b) => b[1] - a[1]).slice(0, 25);

  const ranked = [...originals].sort((a, b) => b.total - a.total);
  const topPosts = ranked.slice(0, 5).map((p) => ({ url: p.url, date: p.date, likes: p.likes, comments: p.comments, shares: p.shares, total: p.total, isOutlier: !!p.isOutlier, content: p.content }));
  const hooks = ranked.slice(0, 12).map((p) => ({ hook: firstLine(p.content), total: p.total, isOutlier: !!p.isOutlier }));

  analysis.push({
    slug: t.slug,
    name: name ? name.name : t.slug,
    headline: name ? name.info : null,
    profileUrl: t.targetUrl,
    website: name ? name.website : null,
    postsCollected: t.posts.length,
    originalCount: originals.length,
    repostCount: t.posts.length - originals.length,
    engagement: { median: med, mean, max: mx },
    outlierThreshold: Math.round(threshold),
    outlierCount: originals.filter((p) => p.isOutlier).length,
    growth: { oldAvg, newAvg, trendMultiple: trend, rising: trend !== null && trend >= 1.3 },
    cadencePerWeek: perWeek,
    dateRange: byDate.length ? { from: byDate[0].date, to: byDate[byDate.length - 1].date } : null,
    topHashtags: topTags,
    topWords,
    hooks,
    topPosts,
  });

  postsOut.push({ slug: t.slug, name: name ? name.name : t.slug, posts: ranked.map(({ _pid, ...rest }) => rest) });
}

analysis.sort((a, b) => b.engagement.median - a.engagement.median);

fs.writeFileSync(path.join(ROOT, "state/linkedin-analysis.json"), JSON.stringify({
  generatedAt: "2026-06-15",
  source: "apify harvestapi~linkedin-profile-posts",
  totalPosts: raw.length,
  creatorCount: analysis.length,
  costUsd: 0.84,
  note: "Verbatim posts. Outlier = original post beating 2.5x that creator's own median engagement. Engagement = likes+comments+shares.",
  skipped,
  creators: analysis,
}, null, 2));

fs.writeFileSync(path.join(ROOT, "state/linkedin-posts.json"), JSON.stringify({ generatedAt: "2026-06-15", creators: postsOut }, null, 2));

console.log("creators:", analysis.length);
for (const c of analysis) console.log(`  ${c.name.padEnd(22)} orig=${c.originalCount} med=${c.engagement.median} max=${c.engagement.max} outliers=${c.outlierCount} trend=${c.growth.trendMultiple} rising=${c.growth.rising} /wk=${c.cadencePerWeek}`);
console.log("wrote state/linkedin-analysis.json + state/linkedin-posts.json");
