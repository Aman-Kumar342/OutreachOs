// Builds the LinkedIn outlier swipe file: every outlier post across the peer
// set, ranked, classified by hook archetype, with multiple-of-median proof.
// Reads state/linkedin-analysis.json + state/linkedin-posts.json.
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const analysis = JSON.parse(fs.readFileSync(path.join(ROOT, "state/linkedin-analysis.json"), "utf8"));
const posts = JSON.parse(fs.readFileSync(path.join(ROOT, "state/linkedin-posts.json"), "utf8"));

const medianBySlug = Object.fromEntries(analysis.creators.map((c) => [c.slug, c.engagement.median]));
const nameBySlug = Object.fromEntries(analysis.creators.map((c) => [c.slug, c.name]));

const firstLine = (t) => (t.split("\n").map((l) => l.trim()).find((l) => l.length > 0) || "").slice(0, 200);

// Archetype classifier, evaluated in priority order against the hook + opening.
function classify(text) {
  const h = firstLine(text).toLowerCase();
  const open = text.slice(0, 240).toLowerCase();
  if (/\b(r\.?i\.?p\.?|death of|is dead|are dead|killed|rip)\b/.test(h)) return "death-of";
  if (/^\s*\d+[\).:]?\s/.test(h) || /\b\d+\s+(things|ways|lessons|reasons|mistakes|steps|signs|rules|tips|prompts|tools|frameworks)\b/.test(h)) return "listicle";
  if (/\b(most (people|companies|founders|agencies|teams)|99%|nobody|everyone|no one|stop believing)\b/.test(open)) return "contrarian";
  if (/(\$\s?\d|\d+%|\bx\b|\d+x|booked|generated|saved|closed|\bARR\b|\bMRR\b|revenue|\d+\s*(hours|hrs|days|leads|clients|calls|deals))/i.test(open)) return "proof-number";
  if (/\?\s*$/.test(h) || /^(how|why|what|when|who|which|where)\b/.test(h)) return "question";
  if (/\b(just |we just |i just |new |launched|shipped|dropped|released|introducing|announcing)\b/.test(h)) return "announcement";
  if (/^(stop|don'?t|never|if you|you (need|should|have to|are)|here'?s|read this|do not)\b/.test(h)) return "command";
  if (/^(i |we |my |last (year|month|week)|\d+ (years|months|weeks) ago|when i|back in)\b/.test(h)) return "personal-story";
  return "statement";
}

const ARCHETYPES = {
  "proof-number": {
    label: "Proof / result number",
    why: "A concrete number (revenue, hours, leads, time) as the hook. Highest-credibility pattern and closest to our outcome-led position.",
    adaptForUs: "Lead with a REAL rebuild number from our proof library (a shipped outcome), never a projection. We own this pattern honestly because our numbers are real, not screenshots.",
  },
  "death-of": {
    label: "Death-of / RIP",
    why: "Declares a tool, role, or method obsolete. High reach via controversy, but ages fast and reads as hype.",
    adaptForUs: "Use sparingly and only when literally true for a client situation (a workflow we actually retired). Frame as the problem we removed, not a hot take.",
  },
  contrarian: {
    label: "Most-people contrarian",
    why: "'Most companies do X wrong' sets up the writer as the corrective. Strong saves/comments.",
    adaptForUs: "Anchor the contrarian claim to the specific diagnosed mistake we keep seeing (e.g. shipping an MVP with no production path). Name the fix as an outcome, not a pitch.",
  },
  listicle: {
    label: "Listicle / numbered",
    why: "Numbered takeaways are skimmable and save-bait. Reliable mid-tier engagement.",
    adaptForUs: "Turn a real teardown into N lessons from one build. Specifics beat generic 'N AI tips'. Each item should reference a real decision we made.",
  },
  question: {
    label: "Question hook",
    why: "Opens a loop the reader wants closed. Good for comments.",
    adaptForUs: "Ask the exact question a stuck founder is Googling ('why does our MVP fall over after launch?'), then answer with the production fix.",
  },
  announcement: {
    label: "Announcement / launch",
    why: "New thing shipped. Reach depends on existing audience; weak for cold reach.",
    adaptForUs: "Only when we ship something a buyer can use (a teardown, a free diagnostic). Tie the launch to the problem it solves, not the feature.",
  },
  command: {
    label: "Command / direct address",
    why: "'Stop doing X' / 'If you... ' grabs the right reader by the collar. Punchy.",
    adaptForUs: "Direct address to one ICP in their words. Pair the command with the outcome they get by listening, no hype verbs (no 10x, no guaranteed).",
  },
  "personal-story": {
    label: "Personal story",
    why: "First-person narrative builds trust and dwell time. Compounds a personal brand.",
    adaptForUs: "Tell the real story of a rescue or rebuild: the mess, the diagnosis, the shipped outcome. This is our strongest long-term lane.",
  },
  statement: {
    label: "Statement / other",
    why: "A flat claim or observation. Mixed performance.",
    adaptForUs: "Sharpen into one of the patterns above before using.",
  },
};

const outliers = [];
for (const c of posts.creators) {
  const med = medianBySlug[c.slug] || 0;
  for (const p of c.posts) {
    if (!p.isOutlier) continue;
    outliers.push({
      creator: nameBySlug[c.slug] || c.name,
      slug: c.slug,
      archetype: classify(p.content),
      hook: firstLine(p.content),
      total: p.total,
      likes: p.likes,
      comments: p.comments,
      shares: p.shares,
      multipleOfMedian: med ? +(p.total / med).toFixed(1) : null,
      date: p.date ? p.date.slice(0, 10) : null,
      url: p.url,
      content: p.content,
    });
  }
}

outliers.sort((a, b) => b.total - a.total);
outliers.forEach((o, i) => (o.rank = i + 1));

const byArchetype = {};
for (const o of outliers) byArchetype[o.archetype] = (byArchetype[o.archetype] || 0) + 1;

const out = {
  generatedAt: "2026-06-15",
  note: "Every outlier post (beat its creator's own median by 2.5x+) across the peer set, ranked by total engagement, classified by hook archetype. Verbatim. adaptForUs guidance keeps us outcome-led and on-style (no hype, real numbers only).",
  totalOutliers: outliers.length,
  byArchetype: Object.entries(byArchetype).sort((a, b) => b[1] - a[1]),
  archetypes: ARCHETYPES,
  entries: outliers,
};

fs.writeFileSync(path.join(ROOT, "state/linkedin-swipe-file.json"), JSON.stringify(out, null, 2));
console.log("outliers:", outliers.length);
console.log("by archetype:", JSON.stringify(out.byArchetype));
console.log("top 5:");
for (const o of outliers.slice(0, 5)) console.log(`  #${o.rank} [${o.archetype}] ${o.total} (${o.multipleOfMedian}x) ${o.creator}: ${o.hook.slice(0, 70)}`);
console.log("wrote state/linkedin-swipe-file.json");
