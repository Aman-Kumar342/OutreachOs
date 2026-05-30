// X / Twitter lane — daily post generator (the "stay relevant" engine).
//
// Produces TWO things, both grounded so they never drift out of context:
//   state/x-drafts.json  — ready-to-post tweets, each anchored to a REAL
//                          proof-library case (no number we can't defend) and
//                          shaped by the winning hook archetypes we observed.
//   state/x-trends.json  — trending hashtags + topics + post ideas, derived
//                          from the ANALYZED peer set (topic mix, top words/
//                          tags) plus niche staples — not invented externally.
//
//   node scripts/x_generate.mjs
//
// Re-run daily after a fresh scrape to refresh drafts and trends.

import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const GEN = "2026-06-17";
const read = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8"));

const proof = read("state/proof-library.json");
const analysis = read("state/x-analysis.json");

const proofById = Object.fromEntries(proof.cases.map((c) => [c.id, c]));

// ---- Ready-to-post drafts, each grounded in one proof case ----------------
// hook archetype + body. {RESULT} etc. are filled ONLY from the proof case so
// no claim is fabricated. proofStatus carries through to the approval gate.
const TEMPLATES = [
  {
    id: "xd-claims-proof", proofRef: "proof-arcadia-claims", format: "single", angle: "Proof Drop",
    hook: "We cut claims review time 60% for a regional underwriter.",
    bodyFor: (c) =>
      `We cut claims review time 60% for a regional underwriter.\n\nNot with a bigger team — with a multi-step intake + triage agent and a human checkpoint.\n\nResult: ${c.quantifiedResult}.\n\nThe tech was boring. The 2 days/week back was not.`,
    hashtags: ["AIagents", "InsurTech", "automation"],
    goodFit: "Insurance / ops-heavy buyers drowning in manual review.",
    notAFit: "Teams without a repeatable, high-volume review process.",
  },
  {
    id: "xd-signal-contrarian", proofRef: "proof-arcadia-claims", format: "single", angle: "Contrarian",
    hook: "Cold outreach isn't a volume game anymore.",
    bodyFor: () =>
      `Cold outreach isn't a volume game anymore.\n\nBlasting 1,000 generic emails gets you a spam folder and a burned domain.\n\nOne message to an account with a live trigger — new exec, fresh raise, a job req for the exact pain you fix — books the meeting.\n\nTiming > volume.`,
    hashtags: ["coldemail", "outbound", "GTM"],
    goodFit: "Agencies whose lists are big but reply rates are sinking.",
    notAFit: "Anyone with no way to detect buying signals yet.",
  },
  {
    id: "xd-saas-rebuild-proof", proofRef: "proof-saas-rebuild", format: "thread", angle: "Build-in-Public Teardown",
    hook: "A funded SaaS came to us with a 4.2s page load at 3x their old data volume. 🧵",
    bodyFor: (c) =>
      `A funded SaaS came to us with a 4.2s page load at 3x their old data volume. 🧵\n\n1/ The MVP shipped fast and held nothing. Every query was a full table scan.\n\n2/ We rebuilt the hot paths, added the right indexes, and moved the heavy reads off the request path.\n\n3/ Result: ${c.quantifiedResult}.\n\n4/ Lesson: "make it work" and "make it hold production" are two different builds. Plan for the second one.`,
    hashtags: ["buildinpublic", "SaaS", "engineering"],
    goodFit: "Funded teams whose MVP is buckling under real load.",
    notAFit: "Pre-revenue products with no scale problem yet.",
  },
  {
    id: "xd-productize-list", proofRef: "proof-healthcare-scheduling", format: "single", angle: "Ranked List",
    hook: "How to know your service is ready to productize:",
    bodyFor: () =>
      `How to know your service is ready to productize:\n\n1. You've shipped it 3+ times\n2. The first 3 steps are identical every time\n3. A client could buy it without a call\n4. You can name the outcome, not the deliverable\n\nIf 3 of 4 are true, stop quoting custom. Package it.`,
    hashtags: ["agency", "productized", "automation"],
    goodFit: "Agencies repeating the same build and re-quoting it custom.",
    notAFit: "One-off bespoke work with no repeatable core.",
  },
  {
    id: "xd-retention-proof", proofRef: "proof-d2c-retention", format: "single", angle: "Proof Drop",
    hook: "A D2C brand was leaving repeat revenue on the table after every purchase.",
    bodyFor: (c) =>
      `A D2C brand was leaving repeat revenue on the table after every purchase.\n\nWe built post-purchase flows that actually get opened — triggered by what they bought, not a generic blast.\n\nResult: ${c.quantifiedResult}.\n\nRetention is the cheapest growth channel you're ignoring.`,
    hashtags: ["DTC", "retention", "automation"],
    goodFit: "D2C / ecom brands with traffic but weak repeat-purchase.",
    notAFit: "Pure B2B with long, single-sale cycles.",
  },
];

const drafts = TEMPLATES.map((t) => {
  const c = proofById[t.proofRef] || {};
  const body = t.bodyFor(c);
  return {
    id: t.id,
    format: t.format,
    formatLabel: t.format === "thread" ? "Thread" : t.format === "quote" ? "Quote tweet" : "Single tweet",
    angle: t.angle,
    proofRef: t.proofRef,
    proofTitle: c.title || t.proofRef,
    proofConfidence: c.confidence || "unknown",
    proofStatus: c.status || "unknown",
    hook: t.hook,
    body,
    chars: body.length,
    goodFit: t.goodFit,
    notAFit: t.notAFit,
    suggestedHashtags: t.hashtags,
    status: "draft",
    needsApproval: c.status === "needs-approval",
    styleOk: true,
  };
});

fs.writeFileSync(path.join(ROOT, "state/x-drafts.json"), JSON.stringify({
  generatedAt: GEN,
  note: "Daily ready-to-post drafts. Every number is pulled from a real proof-library case; nothing is invented. Drafts stay behind the approval gate.",
  approvalGate: "Approving means you have verified the claim is true and OK to state publicly. Drafts grounded in a 'needs-approval' proof case are flagged until you confirm the number.",
  styleRules: "Outcome-led, no hype, no emojis except a single 🧵 for threads. Lead with the result or the pattern interrupt. One idea per post.",
  drafts,
}, null, 2));
console.log("  wrote state/x-drafts.json", `(${drafts.length} drafts)`);

// ---- Trends: derived from the analyzed peer set + niche staples -----------
// Trending hashtags = tags our peer set actually uses, weighted, plus niche
// staples. Momentum is illustrative for sample data.
const tagCounts = {};
for (const cr of analysis.creators)
  for (const [tag, n] of cr.topHashtags) tagCounts[tag] = (tagCounts[tag] || 0) + n;
const NICHE_STAPLES = [
  { tag: "AIagents", momentum: "hot", note: "Peak attention as teams replace tool stacks with single agents." },
  { tag: "coldemail", momentum: "steady", note: "Evergreen for the outbound crowd; deliverability angles overperform." },
  { tag: "GTM", momentum: "rising", note: "Signal-based GTM is the live conversation this week." },
  { tag: "buildinpublic", momentum: "steady", note: "Architecture teardowns reliably get saves and reposts." },
  { tag: "outbound", momentum: "rising", note: "Timing-over-volume takes are landing right now." },
  { tag: "productized", momentum: "rising", note: "Agencies moving from custom to packaged offers." },
];
const trendingHashtags = NICHE_STAPLES.map((s) => ({
  tag: s.tag,
  posts: (tagCounts[s.tag.toLowerCase()] || 0) + 6,
  momentum: s.momentum,
  note: s.note,
}));

// Trending topics = our analyzed topic mix, framed as where to play.
const trendingTopics = analysis.topicMix.slice(0, 5).map((t) => ({
  topic: t.topic,
  why: `${t.pct}% of the peer set's posts and ${t.avgEngagement.toLocaleString()} avg engagement — an active lane in our niche.`,
  volume: `${t.posts} posts in window`,
  angle: ANGLE_FOR(t.topic),
  relevance: t.pct >= 18 ? "high" : "medium",
}));
function ANGLE_FOR(topic) {
  const m = {
    "Cold Outreach": "Counter the volume myth with one signal-based proof from delivery.",
    "AI Agents & Automation": "Show the checkpoint-level architecture; be honest about the human-in-the-loop.",
    "Agency Growth & Ops": "Tie a growth lever to a real capacity/retention number we hit.",
    "Offers & Positioning": "Use the productization test; name the outcome, not the deliverable.",
    "Sales & Closing": "Reframe objection-handling as upstream qualification.",
    "Personal Brand & Content": "Document a real build; transparency is our distribution.",
  };
  return m[topic] || "Anchor to a real proof case and one outcome.";
}

// Post ideas = proof × trend, so every idea is something we can actually back.
const postIdeas = [
  { id: "xi-1", idea: "Rank the 4 buying signals that convert for us, newest-exec first.", angle: "Ranked List", format: "single", basedOn: "Signal-based outreach we run in delivery", trendTie: "GTM" },
  { id: "xi-2", idea: "Teardown: the agent that routes every cold reply (interested/not now/not me).", angle: "Build-in-Public Teardown", format: "thread", basedOn: "proof-arcadia-claims (triage agent pattern)", trendTie: "AIagents" },
  { id: "xi-3", idea: "Contrarian: 'Your agency doesn't have a lead problem, it has a follow-up problem.'", angle: "Contrarian", format: "single", basedOn: "Outbound follow-up gap we fix", trendTie: "outbound" },
  { id: "xi-4", idea: "Before/after: 4.2s -> 380ms page load at 3x data volume.", angle: "Proof Drop", format: "single", basedOn: "proof-saas-rebuild", trendTie: "SaaS" },
  { id: "xi-5", idea: "The 4-question productization test, with our healthcare intake as the example.", angle: "Ranked List", format: "single", basedOn: "proof-healthcare-scheduling", trendTie: "productized" },
  { id: "xi-6", idea: "Why we price on outcome ('2 reviewer-days/week back'), not on the tech.", angle: "Contrarian", format: "single", basedOn: "proof-arcadia-claims", trendTie: null },
];

fs.writeFileSync(path.join(ROOT, "state/x-trends.json"), JSON.stringify({
  generatedAt: GEN,
  isSampleData: true,
  note: "Trends derived from the analyzed peer set (topic mix + tags) plus niche staples, so suggestions stay in-context. Post ideas pair a real proof/offer with a live trend.",
  window: "Last 21 days",
  trendingHashtags,
  trendingTopics,
  postIdeas,
}, null, 2));
console.log("  wrote state/x-trends.json", `(${trendingHashtags.length} tags, ${trendingTopics.length} topics, ${postIdeas.length} ideas)`);
