// Builds the X outlier swipe file: every outlier tweet across the peer set,
// ranked, classified by hook archetype, with multiple-of-median proof.
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const analysis = JSON.parse(fs.readFileSync(path.join(ROOT, "state/twitter-analysis.json"), "utf8"));
const posts = JSON.parse(fs.readFileSync(path.join(ROOT, "state/twitter-posts.json"), "utf8"));

const medianBy = Object.fromEntries(analysis.creators.map((c) => [c.handle, c.engagement.median]));
const nameBy = Object.fromEntries(analysis.creators.map((c) => [c.handle, c.name]));

const firstLine = (t) => (t.split("\n").map((l) => l.trim()).find((l) => l.length > 0) || "").slice(0, 200);

function classify(text) {
  const h = firstLine(text).toLowerCase();
  const open = text.slice(0, 240).toLowerCase();
  if (/\b(r\.?i\.?p\.?|death of|is dead|are dead|killed|rip)\b/.test(h)) return "death-of";
  if (/^\s*\d+[\).:]?\s/.test(h) || /\b\d+\s+(things|ways|lessons|reasons|mistakes|steps|signs|rules|tips|prompts|tools|frameworks)\b/.test(h)) return "listicle";
  if (/\b(most (people|companies|founders|agencies|teams)|99%|nobody|everyone|no one|stop believing|unpopular opinion)\b/.test(open)) return "contrarian";
  if (/(\$\s?\d|\d+%|\b\d+x\b|booked|generated|saved|closed|\bARR\b|\bMRR\b|revenue|\d+\s*(hours|hrs|days|leads|clients|calls|deals|users|signups))/i.test(open)) return "proof-number";
  if (/\?\s*$/.test(h) || /^(how|why|what|when|who|which|where)\b/.test(h)) return "question";
  if (/\b(just |we just |i just |new |launched|shipped|dropped|released|introducing|announcing)\b/.test(h)) return "announcement";
  if (/^(stop|don'?t|never|if you|you (need|should|have to|are)|here'?s|read this|do not|steal)\b/.test(h)) return "command";
  if (/^(i |we |my |last (year|month|week)|\d+ (years|months|weeks) ago|when i|back in)\b/.test(h)) return "personal-story";
  return "statement";
}

const ARCHETYPES = {
  "proof-number": { label: "Proof / result number", why: "A concrete number (revenue, hours, users) as the hook. Highest-credibility pattern and closest to our outcome-led position.", adaptForUs: "Lead with a REAL rebuild number from our proof library, never a projection. We own this honestly because our numbers are real, not screenshots." },
  "death-of": { label: "Death-of / RIP", why: "Declares a tool/role/method obsolete. High reach via controversy, ages fast and reads as hype.", adaptForUs: "Use sparingly and only when literally true for a client situation. Frame as the problem we removed, not a hot take." },
  contrarian: { label: "Contrarian / unpopular opinion", why: "'Most people do X wrong' or 'unpopular opinion' sets up the writer as the corrective. Strong replies/quotes.", adaptForUs: "Anchor to the specific diagnosed mistake we keep seeing (e.g. shipping an MVP with no production path). Name the fix as an outcome." },
  listicle: { label: "Listicle / numbered", why: "Numbered takeaways are skimmable and bookmark-bait. Reliable mid-tier engagement.", adaptForUs: "Turn a real teardown into N lessons from one build. Each item references a real decision we made, not generic tips." },
  question: { label: "Question hook", why: "Opens a loop the reader wants closed. Good for replies.", adaptForUs: "Ask the exact question a stuck founder is searching ('why does our MVP fall over after launch?'), then answer with the production fix." },
  announcement: { label: "Announcement / launch", why: "New thing shipped. Reach depends on existing audience; weak for cold reach.", adaptForUs: "Only when we ship something a buyer can use (a teardown, a free diagnostic). Tie it to the problem it solves." },
  command: { label: "Command / direct address", why: "'Stop doing X' / 'Steal this' grabs the right reader. Punchy, very X-native.", adaptForUs: "Direct address to one ICP in their words. Pair the command with the outcome, no hype verbs (no 10x, no guaranteed)." },
  "personal-story": { label: "Personal story", why: "First-person narrative builds trust and dwell time. Compounds a personal brand.", adaptForUs: "Tell the real story of a rescue or rebuild: the mess, the diagnosis, the shipped outcome. Our strongest long-term lane." },
  statement: { label: "Statement / other", why: "A flat claim or observation. Mixed performance.", adaptForUs: "Sharpen into one of the patterns above before using." },
};

const outliers = [];
for (const c of posts.creators) {
  const med = medianBy[c.handle] || 0;
  for (const p of c.posts) {
    if (!p.isOutlier) continue;
    outliers.push({
      creator: nameBy[c.handle] || c.name,
      handle: c.handle,
      archetype: classify(p.text),
      hook: firstLine(p.text),
      total: p.total,
      likes: p.likes,
      retweets: p.retweets,
      replies: p.replies,
      quotes: p.quotes,
      bookmarks: p.bookmarks,
      views: p.views,
      multipleOfMedian: med ? +(p.total / med).toFixed(1) : null,
      date: p.date,
      url: p.url,
      text: p.text,
    });
  }
}

outliers.sort((a, b) => b.total - a.total);
outliers.forEach((o, i) => (o.rank = i + 1));

const byArchetype = {};
for (const o of outliers) byArchetype[o.archetype] = (byArchetype[o.archetype] || 0) + 1;

fs.writeFileSync(path.join(ROOT, "state/twitter-swipe-file.json"), JSON.stringify({
  generatedAt: "2026-06-18",
  note: "Every outlier tweet (beat its creator's own median by 2.5x+) across the peer set, ranked by engagement, classified by hook archetype. Verbatim. adaptForUs keeps us outcome-led and on-style (real numbers only).",
  totalOutliers: outliers.length,
  byArchetype: Object.entries(byArchetype).sort((a, b) => b[1] - a[1]),
  archetypes: ARCHETYPES,
  entries: outliers,
}, null, 2));

console.log("outliers:", outliers.length);
console.log("by archetype:", JSON.stringify(Object.entries(byArchetype).sort((a, b) => b[1] - a[1])));
console.log("top 6:");
for (const o of outliers.slice(0, 6)) console.log(`  #${o.rank} [${o.archetype}] ${o.total} (${o.multipleOfMedian}x) @${o.handle}: ${o.hook.slice(0, 64)}`);
console.log("wrote state/twitter-swipe-file.json");
