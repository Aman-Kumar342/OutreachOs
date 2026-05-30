// Builds the Reddit outlier swipe file: every outlier post across subreddits,
// ranked, classified by title archetype, with multiple-of-median proof.
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const analysis = JSON.parse(fs.readFileSync(path.join(ROOT, "state/reddit-analysis.json"), "utf8"));
const posts = JSON.parse(fs.readFileSync(path.join(ROOT, "state/reddit-posts.json"), "utf8"));

const medianBy = Object.fromEntries(analysis.subreddits.map((c) => [c.subreddit, c.engagement.median]));

const firstLine = (t) => (t.split("\n").map((l) => l.trim()).find((l) => l.length > 0) || "").slice(0, 200);

function classify(title) {
  const h = title.toLowerCase();
  if (/^(how i|how we|how to)\b/.test(h)) return "how-to-story";
  if (/\?\s*$/.test(h) || /^(why|what|when|who|which|where|is |are |should |can |does |do )/.test(h)) return "question";
  if (/^\s*\d+|\b\d+\s+(things|ways|lessons|reasons|mistakes|steps|tips|tools|lessons)\b/.test(h)) return "listicle";
  if (/\b(looking for|need (help|someone|a dev)|anyone (know|recommend|use)|recommend|hire|hiring|willing to pay)\b/.test(h)) return "ask-for-help";
  if (/(\$\s?\d|\d+%|\bmrr\b|\barr\b|\d+\s*(users|customers|months|days|revenue|k\b))/i.test(h)) return "result-number";
  if (/^(i (built|made|launched|shipped|spent|quit|lost)|we (built|made|launched|shipped))/.test(h)) return "build-story";
  if (/\b(rant|unpopular opinion|hot take|stop|don'?t|never)\b/.test(h)) return "rant-contrarian";
  return "statement";
}

const ARCH = {
  "how-to-story": { label: "How I/we (teardown)", why: "Reddit rewards specific how-I-did-it teardowns with real detail. Top-performing format.", adaptForUs: "Post a real rebuild teardown (the mess, the diagnosis, the shipped outcome) with numbers from our proof library. Value first, no pitch." },
  "result-number": { label: "Result / number", why: "A concrete outcome (MRR, time saved, users) earns upvotes and trust.", adaptForUs: "Lead with a REAL proof number. Reddit punishes fake flexes, so only post numbers we can defend." },
  "build-story": { label: "Build story", why: "First-person 'I built/launched' narratives pull comments and goodwill.", adaptForUs: "Tell the story of a client rescue as our own build narrative, anonymized, outcome-led." },
  question: { label: "Question", why: "Open questions drive comments; the OP becomes the authority in the replies.", adaptForUs: "Ask the question our buyer is Googling, then be the most useful answer in the thread." },
  listicle: { label: "Listicle / guide", why: "Numbered guides are saved and shared. Reliable mid-tier reach.", adaptForUs: "N lessons from real builds, each tied to a decision we made. Specifics over generic tips." },
  "ask-for-help": { label: "Ask-for-help (DEMAND)", why: "Someone asking for help IS a buying signal. Not a content pattern to copy, a lead to answer.", adaptForUs: "Do not copy these. Answer them with genuine help; soft-introduce our work only if it fits, per the channel rules." },
  "rant-contrarian": { label: "Rant / contrarian", why: "Contrarian takes spark debate and reach, but risk on Reddit if not backed up.", adaptForUs: "Only when we can back the take with a real client story. Anchor to the diagnosed mistake we keep seeing." },
  statement: { label: "Statement / other", why: "Flat claim. Mixed performance.", adaptForUs: "Sharpen into how-I or result format first." },
};

const outliers = [];
for (const c of posts.subreddits) {
  const med = medianBy[c.subreddit] || 0;
  for (const p of c.posts) {
    if (!p.isOutlier) continue;
    outliers.push({
      subreddit: c.subreddit,
      category: c.category,
      archetype: classify(p.title),
      hook: firstLine(p.title),
      total: p.total,
      upVotes: p.upVotes,
      comments: p.comments,
      multipleOfMedian: med ? +(p.total / med).toFixed(1) : null,
      isDemandSignal: !!p.isDemandSignal,
      created: p.created,
      url: p.url,
      body: (p.body || "").slice(0, 600),
    });
  }
}
outliers.sort((a, b) => b.total - a.total);
outliers.forEach((o, i) => (o.rank = i + 1));

const byArchetype = {};
for (const o of outliers) byArchetype[o.archetype] = (byArchetype[o.archetype] || 0) + 1;

fs.writeFileSync(path.join(ROOT, "state/reddit-swipe-file.json"), JSON.stringify({
  generatedAt: "2026-06-18",
  note: "Every outlier post (beat its subreddit's own median by 2.5x+) across our wedge subreddits, ranked, classified by title archetype. Verbatim. adaptForUs keeps us value-first and on-style for Reddit.",
  totalOutliers: outliers.length,
  byArchetype: Object.entries(byArchetype).sort((a, b) => b[1] - a[1]),
  archetypes: ARCH,
  entries: outliers,
}, null, 2));

console.log("outliers:", outliers.length, "| by archetype:", JSON.stringify(Object.entries(byArchetype).sort((a, b) => b[1] - a[1])));
console.log("wrote state/reddit-swipe-file.json");
