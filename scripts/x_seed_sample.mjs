// X / Twitter lane — representative sample data generator.
//
// Produces the same JSON shapes the LIVE pipeline (x_scrape.mjs -> x_analyze.mjs
// -> x_swipe.mjs) will emit, so the dashboard works end-to-end before any token
// is added. Every file it writes carries isSampleData:true. Replace by running
// the real scrape once .secrets/apify.token + handles exist.
//
//   node scripts/x_seed_sample.mjs
//
// Niche: AI-powered GTM / outreach automation for agencies. Personas and
// numbers are illustrative; tweet text is hand-written to read like the niche.

import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const GEN = "2026-06-17";

// ---- Topic taxonomy (also used by the live analyzer's classifier) ----
export const TOPICS = [
  { key: "outreach", label: "Cold Outreach", color: "var(--blue)", kw: ["cold email", "outreach", "deliverability", "open rate", "reply rate", "inbox", "sequence", "spintax", "domains", "subject line", "follow-up", "outbound"] },
  { key: "agents", label: "AI Agents & Automation", color: "var(--accent-strong)", kw: ["agent", "automation", "workflow", "llm", "claude", "gpt", "rag", "prompt", "n8n", "zapier", "scrape", "enrichment", "ai sdr"] },
  { key: "growth", label: "Agency Growth & Ops", color: "var(--positive)", kw: ["mrr", "retainer", "churn", "clients", "agency", "hiring", "delivery", "capacity", "scale", "ops", "onboard"] },
  { key: "offers", label: "Offers & Positioning", color: "var(--amber)", kw: ["offer", "niche", "positioning", "pricing", "productize", "guarantee", "icp", "value prop", "package"] },
  { key: "sales", label: "Sales & Closing", color: "var(--red)", kw: ["close", "demo", "call", "objection", "discovery", "proposal", "pipeline", "deal", "booked", "follow up", "quota"] },
  { key: "brand", label: "Personal Brand & Content", color: "var(--text-faint, #888)", kw: ["build in public", "audience", "content", "thread", "post", "followers", "ghostwriting", "personal brand"] },
];
const TOPIC_BY_KEY = Object.fromEntries(TOPICS.map((t) => [t.key, t]));

// ---- Personas + hand-written posts ----------------------------------------
// e = [likes, replies, reposts, bookmarks, views]. topic = taxonomy key.
const CREATORS = [
  {
    slug: "gtm_jordan", name: "Jordan Mehta", followers: 28400, verified: true,
    bio: "Cold outreach systems for B2B agencies. 9-figure pipeline built on email. Sharing the plays.",
    posts: [
      { d: "2026-06-15", topic: "outreach", e: [2100, 180, 340, 920, 142000], t: "Everyone obsesses over the subject line.\n\nMeanwhile the actual reason your cold email dies: you sent it from a domain with no warmup and a 14% spam rate.\n\nFix deliverability first. Copy is the last 10%." },
      { d: "2026-06-12", topic: "agents", e: [1640, 95, 210, 610, 98000], t: "Built an AI SDR that researches a lead, finds a real trigger, and drafts a 3-line opener.\n\nReply rate went from 4% to 11%.\n\nThe unlock wasn't the model. It was feeding it the right signal." },
      { d: "2026-06-10", topic: "outreach", e: [410, 32, 41, 120, 31000], t: "Cold email is not dead.\n\nYour 9-step sequence with zero personalization is dead." },
      { d: "2026-06-08", topic: "offers", e: [380, 44, 29, 88, 27000], t: "A niche offer outsells a clever one.\n\n'We help X do Y' beats 'full-service growth partner' every single time." },
      { d: "2026-06-05", topic: "sales", e: [290, 21, 18, 60, 19000], t: "The fastest way to kill a deal on a discovery call: pitch before you diagnose." },
      { d: "2026-06-02", topic: "growth", e: [520, 60, 47, 140, 38000], t: "Hot take: most agencies don't have a lead problem.\n\nThey have a follow-up problem. 80% of your pipeline is sitting in 'no response' right now." },
      { d: "2026-05-29", topic: "outreach", e: [340, 28, 22, 70, 22000], t: "3 inboxes per domain. Warm for 3 weeks. Cap at 30 sends/inbox/day.\n\nBoring. Works. Skip it and you're shouting into a spam folder." },
    ],
  },
  {
    slug: "aarav_builds", name: "Aarav Shah", followers: 19200, verified: true,
    bio: "Building AI agents for sales teams. In public. Ex-RevOps. Threads on what actually ships.",
    posts: [
      { d: "2026-06-16", topic: "agents", e: [3200, 240, 540, 1480, 210000], t: "I replaced our entire lead-enrichment stack with one Claude agent + 3 APIs.\n\n$1,900/mo of tools → $140/mo.\n\nHere's the exact architecture 🧵" },
      { d: "2026-06-13", topic: "agents", e: [880, 70, 110, 320, 64000], t: "The trap with AI agents: you build a 12-step autonomous flow that breaks silently.\n\nShip the 3-step one with a human checkpoint. It survives contact with reality." },
      { d: "2026-06-11", topic: "growth", e: [610, 55, 48, 180, 41000], t: "Productizing a service = picking the 3 things you do every time and refusing to do the 4th.\n\nThe 'no' is the product." },
      { d: "2026-06-09", topic: "agents", e: [430, 38, 31, 95, 28000], t: "Stop fine-tuning. 90% of 'we need a custom model' is actually 'we need better retrieval and a tighter prompt.'" },
      { d: "2026-06-06", topic: "outreach", e: [350, 30, 25, 78, 24000], t: "Signal > volume.\n\nOne email to someone who just raised a round beats 500 to a cold list." },
      { d: "2026-06-03", topic: "brand", e: [260, 22, 14, 50, 17000], t: "Building in public works because it forces you to ship something worth talking about every week." },
      { d: "2026-05-30", topic: "sales", e: [300, 26, 19, 62, 20000], t: "Demos don't close deals. The 20-minute async Loom you send after the demo closes deals." },
    ],
  },
  {
    slug: "sales_sasha", name: "Sasha Lindqvist", followers: 41100, verified: true,
    bio: "Outbound that books meetings. RevOps for agencies & SaaS. I send the emails I tweet about.",
    posts: [
      { d: "2026-06-16", topic: "sales", e: [1900, 210, 280, 740, 120000], t: "Booked 14 meetings last week with a 4-line email.\n\nNo 'hope this finds you well.'\nNo 'quick question.'\n\nJust: trigger → problem → proof → ask. That's it." },
      { d: "2026-06-14", topic: "outreach", e: [720, 64, 90, 240, 52000], t: "Your reply rate is low because every line is about you.\n\nCount the 'we' and 'our' in your last cold email. Now cut it in half." },
      { d: "2026-06-12", topic: "outreach", e: [560, 48, 60, 160, 39000], t: "The best cold opener I've ever sent was 9 words long and ended in a question they couldn't not answer." },
      { d: "2026-06-09", topic: "sales", e: [480, 40, 38, 110, 32000], t: "Objection handling is a myth. If you're handling objections, you mis-qualified upstream." },
      { d: "2026-06-07", topic: "agents", e: [390, 33, 28, 85, 26000], t: "I let an agent draft my follow-ups and I approve them in 30 seconds each.\n\nKept the judgment. Killed the typing." },
      { d: "2026-06-04", topic: "offers", e: [340, 29, 22, 70, 23000], t: "If your offer needs a 20-slide deck to explain, it's not an offer. It's a hope." },
      { d: "2026-06-01", topic: "growth", e: [410, 36, 30, 92, 28000], t: "Agencies stall at $30k MRR for one reason: the founder is still the best closer and won't let go of the inbox." },
    ],
  },
  {
    slug: "leo_pipelines", name: "Leo Castellano", followers: 12700, verified: false,
    bio: "Agency owner. Went $0→$40k MRR with AI-assisted outbound. Documenting the system, no fluff.",
    posts: [
      { d: "2026-06-15", topic: "growth", e: [980, 88, 130, 360, 71000], t: "18 months ago: cold DMing strangers, $0.\nToday: $40k MRR, 6 clients, 2 contractors.\n\nThe single biggest lever? Saying no to anyone outside my niche. Here's the breakdown 🧵" },
      { d: "2026-06-12", topic: "offers", e: [430, 40, 33, 96, 29000], t: "I raised prices 3x in a year and closed MORE deals.\n\nCheap signals 'risky' to a serious buyer. Price is positioning." },
      { d: "2026-06-10", topic: "growth", e: [310, 28, 20, 64, 21000], t: "Your first hire shouldn't be a salesperson. It should be whoever frees up YOUR selling time." },
      { d: "2026-06-08", topic: "agents", e: [360, 31, 26, 72, 24000], t: "I don't sell 'AI automation.' I sell '2 reviewer-days a week back.' Nobody buys the tech. They buy the time." },
      { d: "2026-06-05", topic: "outreach", e: [280, 24, 17, 55, 18000], t: "Cold outreach that works in 2026 looks like a research report with an ask at the end, not a pitch." },
      { d: "2026-06-02", topic: "sales", e: [250, 21, 15, 48, 16000], t: "Stop discounting to close. Add a deadline instead. Scarcity closes; desperation repels." },
      { d: "2026-05-28", topic: "brand", e: [220, 18, 12, 40, 14000], t: "Posting my numbers publicly got me 3 inbound clients. Transparency is a distribution strategy." },
    ],
  },
  {
    slug: "maya_signals", name: "Maya Okonkwo", followers: 33800, verified: true,
    bio: "Demand gen + signal-based outreach. I find buyers before they fill out a form.",
    posts: [
      { d: "2026-06-16", topic: "outreach", e: [1450, 130, 200, 520, 95000], t: "Buying signals that actually convert, ranked:\n\n1. New exec in a relevant role (30d)\n2. Hiring for the pain you solve\n3. Just raised funding\n4. Competitor switch\n\nVolume is dead. Timing is everything." },
      { d: "2026-06-13", topic: "agents", e: [690, 58, 82, 230, 49000], t: "I built a watcher that pings me when a target account posts a job req matching our ICP.\n\nThat single trigger is now 40% of booked revenue." },
      { d: "2026-06-11", topic: "offers", e: [470, 41, 36, 105, 31000], t: "Your ICP is not 'B2B companies.' That's a TAM. Your ICP is the 200 accounts where your offer is a painkiller, not a vitamin." },
      { d: "2026-06-08", topic: "outreach", e: [380, 32, 27, 80, 25000], t: "Personalization isn't '{first_name}.' It's referencing the exact thing they shipped last week." },
      { d: "2026-06-06", topic: "growth", e: [330, 28, 21, 66, 22000], t: "Demand gen for agencies: you don't need more channels. You need to go deeper on the one that's already working." },
      { d: "2026-06-03", topic: "sales", e: [300, 25, 18, 58, 19000], t: "The follow-up that books the meeting: 'Saw you're hiring 3 SDRs — is the goal more pipeline or faster ramp?' Specific beats polite." },
      { d: "2026-05-31", topic: "brand", e: [240, 20, 13, 44, 15000], t: "Write the post you wish someone had sent you when you were stuck. That's the whole content strategy." },
    ],
  },
  {
    slug: "deepwork_dan", name: "Dan Whitfield", followers: 9800, verified: false,
    bio: "Automating the boring parts of sales so humans do the human parts. Practical AI, no hype.",
    posts: [
      { d: "2026-06-14", topic: "agents", e: [540, 50, 70, 190, 38000], t: "The boring AI win nobody tweets about: an agent that reads every reply and routes it (interested / not now / not me) with 96% accuracy.\n\nSaved my client 6 hours a week. Unsexy. Huge." },
      { d: "2026-06-11", topic: "agents", e: [320, 28, 22, 64, 21000], t: "Don't automate a broken process. You'll just get to the wrong answer faster." },
      { d: "2026-06-09", topic: "outreach", e: [260, 22, 16, 50, 17000], t: "If you can't measure reply rate by sequence step, you're not running outbound. You're guessing in public." },
      { d: "2026-06-07", topic: "growth", e: [230, 19, 13, 42, 15000], t: "Capacity is the silent killer. Sign 2 clients you can't deliver for and you'll lose 4 to churn." },
      { d: "2026-06-04", topic: "sales", e: [210, 17, 11, 38, 13000], t: "A 'maybe' is a 'no' with better manners. Chase the fast no; it's a gift." },
      { d: "2026-06-01", topic: "offers", e: [240, 20, 14, 46, 16000], t: "Productized offer test: can a new client buy it without a call? If not, you have a service, not a product." },
      { d: "2026-05-29", topic: "agents", e: [200, 16, 10, 36, 12000], t: "Every 'autonomous agent' demo hides a human fixing it off-camera. Build for the checkpoint, not the magic." },
    ],
  },
];

// ---- helpers --------------------------------------------------------------
const median = (arr) => {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
};
const ts = (d) => new Date(d + "T12:00:00Z").getTime();
const firstLine = (t) => (t.split("\n").map((l) => l.trim()).find((l) => l.length > 0) || "").slice(0, 160);
const round = (n) => Math.round(n);

const STOP = new Set("the a an and or but if then of to in on for with at by from as is are was were be been being this that these those it its i you he she we they them your our their my me us do does did doing have has had will would can could should not no so than too very just about into over out up one get like really what when how why who which while because more most some such only same other don't can't i'm we're you're they're got make made go your you our it's".split(/\s+/));

function classifyTopic(text) {
  const low = text.toLowerCase();
  let best = "growth", bestScore = 0;
  for (const t of TOPICS) {
    let score = 0;
    for (const k of t.kw) if (low.includes(k)) score += 1;
    if (score > bestScore) { bestScore = score; best = t.key; }
  }
  return best;
}

// Posts carry `topic` as the taxonomy LABEL; group by label and match TOPICS by label.
function topicMixFor(posts) {
  const by = {};
  for (const p of posts) {
    by[p.topic] ??= { posts: 0, eng: 0 };
    by[p.topic].posts += 1;
    by[p.topic].eng += p.total;
  }
  const total = posts.length || 1;
  return TOPICS
    .filter((t) => by[t.label])
    .map((t) => ({
      topic: t.label,
      posts: by[t.label].posts,
      pct: round((by[t.label].posts / total) * 100),
      avgEngagement: round(by[t.label].eng / by[t.label].posts),
      color: t.color,
    }))
    .sort((a, b) => b.posts - a.posts);
}

// ---- build per-creator analysis ------------------------------------------
const creatorsOut = [];
const postsOut = [];
const allOutliers = [];

for (const c of CREATORS) {
  const posts = c.posts.map((p, i) => {
    const [likes, replies, reposts, bookmarks, views] = p.e;
    const total = likes + replies + reposts + bookmarks;
    return {
      id: `${c.slug}-${i + 1}`,
      url: `https://x.com/${c.slug}/status/${190000000000000000n + BigInt(i * 7 + c.slug.length)}`,
      type: p.t.includes("🧵") ? "thread" : "tweet",
      isOriginal: true,
      isThread: p.t.includes("🧵"),
      date: p.d,
      ts: ts(p.d),
      content: p.t,
      likes, replies, reposts, bookmarks, views,
      total,
      topic: TOPIC_BY_KEY[p.topic].label,
      _topicKey: p.topic,
    };
  });

  const totals = posts.map((p) => p.total);
  const med = median(totals);
  const mean = round(totals.reduce((a, b) => a + b, 0) / totals.length);
  const mx = Math.max(...totals);
  const threshold = Math.max(med * 2.5, mean * 1.5, 1);
  for (const p of posts) p.isOutlier = p.total >= threshold && p.total > med;

  const byDate = [...posts].sort((a, b) => a.ts - b.ts);
  const third = Math.max(1, Math.floor(byDate.length / 3));
  const oldAvg = round(byDate.slice(0, third).reduce((a, b) => a + b.total, 0) / third);
  const newAvg = round(byDate.slice(-third).reduce((a, b) => a + b.total, 0) / third);
  const trend = oldAvg ? +(newAvg / oldAvg).toFixed(2) : null;

  const spanDays = (byDate[byDate.length - 1].ts - byDate[0].ts) / 86400000;
  const perWeek = spanDays > 0 ? +((posts.length / spanDays) * 7).toFixed(1) : null;

  const tags = {}, words = {};
  for (const p of posts) {
    for (const m of p.content.matchAll(/#(\w+)/g)) tags[m[1].toLowerCase()] = (tags[m[1].toLowerCase()] || 0) + 1;
    for (const w of p.content.toLowerCase().replace(/[#@]/g, "").match(/[a-z][a-z'-]{2,}/g) || []) {
      if (!STOP.has(w)) words[w] = (words[w] || 0) + 1;
    }
  }
  const ranked = [...posts].sort((a, b) => b.total - a.total);

  creatorsOut.push({
    slug: c.slug,
    handle: `@${c.slug}`,
    name: c.name,
    bio: c.bio,
    profileUrl: `https://x.com/${c.slug}`,
    followers: c.followers,
    verified: c.verified,
    postsCollected: posts.length,
    originalCount: posts.length,
    repostCount: 0,
    engagement: { median: med, mean, max: mx },
    outlierThreshold: round(threshold),
    outlierCount: posts.filter((p) => p.isOutlier).length,
    growth: { oldAvg, newAvg, trendMultiple: trend, rising: trend !== null && trend >= 1.3 },
    cadencePerWeek: perWeek,
    dateRange: { from: byDate[0].date, to: byDate[byDate.length - 1].date },
    topHashtags: Object.entries(tags).sort((a, b) => b[1] - a[1]).slice(0, 10),
    topWords: Object.entries(words).sort((a, b) => b[1] - a[1]).slice(0, 22),
    topicMix: topicMixFor(posts),
    hooks: ranked.slice(0, 10).map((p) => ({ hook: firstLine(p.content), total: p.total, isOutlier: !!p.isOutlier })),
    topPosts: ranked.slice(0, 5).map(({ _topicKey, ...rest }) => rest),
  });

  postsOut.push({
    slug: c.slug, handle: `@${c.slug}`, name: c.name,
    posts: ranked.map(({ _topicKey, ...rest }) => rest),
  });

  for (const p of posts) if (p.isOutlier) {
    allOutliers.push({ creator: c.name, handle: `@${c.slug}`, slug: c.slug, post: p, median: med });
  }
}

creatorsOut.sort((a, b) => b.engagement.median - a.engagement.median);

// ---- aggregate topic mix (whole peer set) --------------------------------
const allPosts = postsOut.flatMap((c) => c.posts);
const aggMix = topicMixFor(allPosts.map((p) => ({ topic: p.topic, total: p.total })));

// ---- swipe file (outliers, classified by hook archetype) -----------------
const ARCHETYPES = {
  contrarian: { label: "Contrarian", why: "Names a belief the audience holds, then flips it. Pattern interrupt earns the read.", adaptForUs: "Open with the outreach myth our buyers believe ('more volume = more meetings'), then counter with our signal-based proof." },
  proofdrop: { label: "Proof Drop", why: "Leads with a concrete result/number. Specificity is credibility.", adaptForUs: "Lead with a real proof-library number (60% claims-review cut) — never a number we can't defend." },
  listicle: { label: "Ranked List", why: "Numbered list of signals/steps. Skimmable, saveable, screenshot-friendly.", adaptForUs: "Rank the buying signals or outreach steps we actually use in delivery." },
  teardown: { label: "Build-in-Public Teardown", why: "Shows the exact architecture/process. Builders reward transparency.", adaptForUs: "Show our agent architecture at a checkpoint level — honest about the human-in-the-loop." },
};
function archetypeFor(text) {
  const low = text.toLowerCase();
  if (/^\d|ranked|signals that|steps|:\n\n1\.|\b1\.\s/.test(text)) return "listicle";
  if (/here's the|architecture|breakdown|🧵|replaced|built a/.test(low)) return "teardown";
  if (/myth|not dead|hot take|everyone|stop |nobody/.test(low)) return "contrarian";
  return "proofdrop";
}
allOutliers.sort((a, b) => b.post.total - a.post.total);
const swipeEntries = allOutliers.map((o, i) => ({
  rank: i + 1,
  creator: o.creator,
  handle: o.handle,
  slug: o.slug,
  archetype: archetypeFor(o.post.content),
  hook: firstLine(o.post.content),
  total: o.post.total,
  likes: o.post.likes,
  replies: o.post.replies,
  reposts: o.post.reposts,
  multipleOfMedian: o.median ? +(o.post.total / o.median).toFixed(1) : null,
  date: o.post.date,
  url: o.post.url,
  content: o.post.content,
}));
const archCounts = {};
for (const e of swipeEntries) archCounts[e.archetype] = (archCounts[e.archetype] || 0) + 1;

// ---- write files ----------------------------------------------------------
const W = (rel, obj) => {
  const f = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(obj, null, 2));
  console.log("  wrote", rel);
};

W("state/x-analysis.json", {
  generatedAt: GEN,
  source: "REPRESENTATIVE SAMPLE (x_seed_sample.mjs). Replace via apify x-scrape.",
  totalPosts: allPosts.length,
  creatorCount: creatorsOut.length,
  costUsd: 0,
  isSampleData: true,
  note: "Sample data for the AI-GTM/outreach niche. Outlier = original post beating 2.5x that creator's own median engagement (likes+replies+reposts+bookmarks). Run the live scrape to replace with real tweets.",
  skipped: [],
  topicMix: aggMix,
  creators: creatorsOut,
});

W("state/x-posts.json", { generatedAt: GEN, isSampleData: true, creators: postsOut });

W("state/x-swipe-file.json", {
  generatedAt: GEN,
  isSampleData: true,
  note: "Every sample outlier ranked, classified by hook archetype, with how to adapt it to our outcome-led style.",
  totalOutliers: swipeEntries.length,
  byArchetype: Object.entries(archCounts).sort((a, b) => b[1] - a[1]),
  archetypes: ARCHETYPES,
  entries: swipeEntries,
});

console.log(`X sample: ${creatorsOut.length} creators, ${allPosts.length} posts, ${swipeEntries.length} outliers.`);
