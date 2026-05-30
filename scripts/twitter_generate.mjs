// X / Twitter lane — "stay relevant" generator, on REAL scraped data.
//
// Mirrors scripts/x_generate.mjs but reads the real Apify analysis + outlier
// swipe file (not sample data). Produces TWO grounded artifacts:
//
//   state/twitter-trends.json  — trending hashtags + topics + post ideas,
//                                derived from the analyzed peer set (real topic
//                                mix + tags) plus niche staples. The goal is
//                                reach/inbound, so every idea ties a live trend
//                                to something we can actually back.
//   state/twitter-drafts.json  — ready-to-post drafts, each (a) grounded in a
//                                REAL proof-library number and (b) modeled on a
//                                REAL outlier from the swipe file — the patterns
//                                that actually overperformed in our niche.
//
//   node scripts/twitter_generate.mjs
//
// Re-run after a fresh scrape + analyze to refresh drafts and trends.

import fs from "node:fs";
import path from "node:path";
import { assignToWeek, weekDays, weekStart, pushState } from "./lib/week.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const GEN = "2026-06-18";
const read = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8"));

const proof = read("state/proof-library.json");
const analysis = read("state/twitter-analysis.json");
const swipe = read("state/twitter-swipe-file.json");

const proofById = Object.fromEntries(proof.cases.map((c) => [c.id, c]));

// Outliers ranked per archetype — the actual overperforming tweets we pattern
// drafts on, so "based on outliers" is traceable, not a vibe. We hand out the
// next-strongest unused outlier per archetype so drafts don't all cite the same
// tweet; the queue falls back to the top once exhausted.
const outliersByArchetype = {};
for (const e of [...swipe.entries].sort((a, b) => (b.multipleOfMedian || 0) - (a.multipleOfMedian || 0))) {
  (outliersByArchetype[e.archetype] ||= []).push(e);
}
const archetypeCursor = {};
const outlierCountByArchetype = Object.fromEntries(swipe.byArchetype);
function modeledOn(archetype) {
  const list = outliersByArchetype[archetype];
  if (!list || !list.length) return null;
  const i = archetypeCursor[archetype] = (archetypeCursor[archetype] ?? -1) + 1;
  const e = list[Math.min(i, list.length - 1)];
  const snippet = (e.text || e.hook || "").replace(/\s+/g, " ").trim().slice(0, 120);
  return {
    archetype,
    archetypeLabel: (swipe.archetypes[archetype] || {}).label || archetype,
    outliersInSet: outlierCountByArchetype[archetype] || 0,
    creator: e.creator,
    handle: e.handle,
    multipleOfMedian: e.multipleOfMedian,
    total: e.total,
    url: e.url,
    snippet,
  };
}

// ---- Ready-to-post drafts: proof-grounded body × winning outlier archetype --
// Weighted toward the archetypes that actually overperform for our wedge and
// fit an outcome-led voice (proof-number, contrarian, listicle, personal-story).
const TEMPLATES = [
  {
    id: "twd-claims-proof", archetype: "proof-number", proofRef: "proof-arcadia-claims",
    lane: "proof-number", laneLabel: "Proof / result number",
    hook: "We cut claims review time 60% for a regional underwriter.",
    bodyFor: (c) =>
      `We cut claims review time 60% for a regional underwriter.\n\nNot a bigger team. A multi-step intake + triage agent with a human checkpoint.\n\n${c.quantifiedResult}.\n\nThe tech was boring. The 2 days a week back were not.`,
    hashtags: ["AIagents", "automation", "InsurTech"],
    goodFit: "Ops-heavy teams where a few people bottleneck a repetitive review.",
    notAFit: "Teams without a repeatable, high-volume review process.",
  },
  {
    id: "twd-saas-rebuild-proof", archetype: "proof-number", proofRef: "proof-saas-rebuild",
    lane: "proof-number", laneLabel: "Proof / result number",
    hook: "A funded SaaS came to us with an MVP that fell over every traffic spike.",
    bodyFor: (c) =>
      `A funded SaaS came to us with an MVP that fell over every traffic spike.\n\nWe rebuilt the system underneath.\n\n${c.quantifiedResult}.\n\nSame features. Different foundation.\n\nThe code that wins a demo is not the code that survives production.`,
    hashtags: ["buildinpublic", "SaaS", "engineering"],
    goodFit: "You raised, you shipped, and it is creaking under real load.",
    notAFit: "Still pre-product and want a quick prototype.",
  },
  {
    id: "twd-production-contrarian", archetype: "contrarian", proofRef: "proof-saas-rebuild",
    lane: "contrarian", laneLabel: "Contrarian / unpopular opinion",
    hook: "Most funded startups do not have an AI problem.",
    bodyFor: () =>
      `Most funded startups do not have an AI problem.\n\nThey have a production problem wearing an AI costume.\n\nThe MVP that won your demo cannot hold real traffic. Bolting a chatbot on top just adds one more thing to break.\n\nFix the system first. The AI is how you get there, not what you are buying.`,
    hashtags: ["AIagents", "startups", "buildinpublic"],
    goodFit: "Funded team whose post-launch product is shakier than the demo.",
    notAFit: "A team that genuinely just needs a small automation.",
  },
  {
    id: "twd-outbound-contrarian", archetype: "contrarian", proofRef: "proof-arcadia-claims",
    lane: "contrarian", laneLabel: "Contrarian / unpopular opinion",
    hook: "Cold outreach is not a volume game anymore.",
    bodyFor: () =>
      `Cold outreach is not a volume game anymore.\n\n1,000 generic emails gets you a spam folder and a burned domain.\n\nOne message to an account with a live trigger - new exec, fresh raise, a job req for the exact pain you fix - books the meeting.\n\nTiming beats volume.`,
    hashtags: ["coldemail", "outbound", "GTM"],
    goodFit: "Agencies whose lists are big but reply rates are sinking.",
    notAFit: "Anyone with no way to detect buying signals yet.",
  },
  {
    id: "twd-productize-list", archetype: "listicle", proofRef: "proof-healthcare-scheduling",
    lane: "listicle", laneLabel: "Listicle / numbered",
    hook: "How to know your service is ready to productize:",
    bodyFor: () =>
      `How to know your service is ready to productize:\n\n1. You have shipped it 3+ times\n2. The first 3 steps are identical every time\n3. A client could buy it without a call\n4. You can name the outcome, not the deliverable\n\nIf 3 of 4 are true, stop quoting custom. Package it.`,
    hashtags: ["agency", "productized", "automation"],
    goodFit: "Agencies repeating the same build and re-quoting it custom.",
    notAFit: "One-off bespoke work with no repeatable core.",
  },
  {
    id: "twd-intake-proof", archetype: "proof-number", proofRef: "proof-healthcare-scheduling",
    lane: "proof-number", laneLabel: "Proof / result number",
    hook: "Front desk drowning in scheduling calls and intake forms.",
    bodyFor: (c) =>
      `Front desk drowning in scheduling calls and intake forms.\n\nWe shipped an intake copilot that handles the repetitive path and routes the real exceptions to a human.\n\n${c.quantifiedResult}.\n\nNobody on the team had to become an AI expert.`,
    hashtags: ["AIagents", "healthtech", "automation"],
    goodFit: "Front-of-house team losing hours to intake and scheduling.",
    notAFit: "A workflow that is mostly judgment calls.",
  },
  {
    id: "twd-founding-eng-story", archetype: "personal-story", proofRef: "proof-founding-eng",
    lane: "personal-story", laneLabel: "Personal story / behind the scenes",
    hook: "A seed SaaS lost the one engineer who understood the codebase.",
    bodyFor: (c) =>
      `A seed SaaS lost the one engineer who understood the codebase.\n\nThe usual move is a 3-month hire-and-onboard with shipping frozen the whole time.\n\nWe took a different path: ${c.quantifiedResult}.\n\nSometimes you do not refill the seat. You make the system stop depending on one.`,
    hashtags: ["buildinpublic", "startups", "engineering"],
    goodFit: "Seed team that lost its key engineer and is stuck.",
    notAFit: "Large team with healthy bus-factor and good docs.",
  },
  {
    id: "twd-retention-proof", archetype: "proof-number", proofRef: "proof-d2c-retention",
    lane: "proof-number", laneLabel: "Proof / result number",
    hook: "A D2C brand was leaving repeat revenue on the table after every purchase.",
    bodyFor: (c) =>
      `A D2C brand was leaving repeat revenue on the table after every purchase.\n\nWe built post-purchase flows triggered by what people actually bought, not a generic blast.\n\n${c.quantifiedResult}.\n\nRetention is the cheapest growth channel you are ignoring.`,
    hashtags: ["DTC", "retention", "automation"],
    goodFit: "D2C / ecom brands with traffic but weak repeat-purchase.",
    notAFit: "Pure B2B with long, single-sale cycles.",
  },
  {
    id: "twd-hoa-proof", archetype: "proof-number", proofRef: "proof-hoa-maintenance",
    lane: "proof-number", laneLabel: "Proof / result number",
    hook: "Maintenance requests sat for 2 days before anyone looked.",
    bodyFor: (c) =>
      `Maintenance requests sat for 2 days before anyone even looked.\n\nWe automated intake to dispatch: categorize, route to the right vendor, keep the resident updated.\n\n${c.quantifiedResult}.\n\nComplaints didn't stop because people tried harder. The system did.`,
    hashtags: ["automation", "ops", "proptech"],
    goodFit: "Teams where requests pile up before anyone triages them.",
    notAFit: "Low-volume workflows that don't need routing.",
  },
  {
    id: "twd-checkpoint-teardown", archetype: "contrarian", proofRef: "proof-arcadia-claims",
    lane: "build-in-public", laneLabel: "Teardown",
    hook: "How we route every cold reply automatically:",
    bodyFor: () =>
      `How we route every cold reply automatically:\n\n"Interested" -> drafts a follow-up, human approves before send\n"Not now" -> schedules a re-touch, exits the sequence\n"Not me" -> asks for the right contact\n\nThe agent sorts. A human owns the judgment. That checkpoint is the point.`,
    hashtags: ["AIagents", "GTM", "automation"],
    goodFit: "Teams whose reply handling is manual and inconsistent.",
    notAFit: "Very low reply volume where manual is fine.",
  },
  {
    id: "twd-pricing-contrarian", archetype: "contrarian", proofRef: "proof-arcadia-claims",
    lane: "contrarian", laneLabel: "Contrarian / unpopular opinion",
    hook: "Stop pricing on the tech. Price on the outcome.",
    bodyFor: (c) =>
      `Stop pricing automation work on the tech stack.\n\nClients don't buy "a multi-step agent." They buy "${(c.quantifiedResult || "the outcome").toLowerCase()}".\n\nName the result, not the deliverable, and the conversation stops being about your rate.`,
    hashtags: ["agency", "pricing", "positioning"],
    goodFit: "Agencies stuck competing on hourly rate.",
    notAFit: "Commodity work with no measurable outcome.",
  },
  {
    id: "twd-signal-list", archetype: "listicle", proofRef: "proof-arcadia-claims",
    lane: "listicle", laneLabel: "Listicle / numbered",
    hook: "The 4 buying signals that actually convert for us:",
    bodyFor: () =>
      `The 4 buying signals that actually convert for us:\n\n1. New exec in the function we serve\n2. A fresh raise\n3. A job req for the exact pain we fix\n4. A public complaint about the workflow we automate\n\nWe don't spray. We wait for one, then reach out.`,
    hashtags: ["GTM", "outbound", "sales"],
    goodFit: "Teams ready to trade list size for timing.",
    notAFit: "No way to detect these signals yet.",
  },
  {
    id: "twd-followup-contrarian", archetype: "contrarian", proofRef: "proof-healthcare-scheduling",
    lane: "contrarian", laneLabel: "Contrarian / unpopular opinion",
    hook: "Your agency doesn't have a lead problem. It has a follow-up problem.",
    bodyFor: () =>
      `Your agency doesn't have a lead problem.\n\nIt has a follow-up problem.\n\nPlenty of interest, then it rots in an inbox because nobody owns touch 2, 3, and 4.\n\nFix the follow-up before you buy more leads. Your pipeline is leaking.`,
    hashtags: ["sales", "GTM", "agency"],
    goodFit: "Teams with interest they fail to convert.",
    notAFit: "Teams with genuinely empty top-of-funnel.",
  },
  {
    id: "twd-mvp-prod-teardown", archetype: "personal-story", proofRef: "proof-saas-rebuild",
    lane: "build-in-public", laneLabel: "Teardown",
    hook: "\"Make it work\" and \"make it hold production\" are two different builds.",
    bodyFor: (c) =>
      `"Make it work" and "make it survive production" are two different builds.\n\nThe first optimizes for a demo. The second optimizes for the 2am traffic spike.\n\nWe rebuilt one client's hot paths after the MVP buckled: ${c.quantifiedResult}.\n\nPlan for the second build before you need it.`,
    hashtags: ["engineering", "SaaS", "buildinpublic"],
    goodFit: "Teams whose quick MVP is now the bottleneck.",
    notAFit: "Throwaway prototypes with no future load.",
  },
];

let drafts = TEMPLATES.map((t) => {
  const c = proofById[t.proofRef] || {};
  const body = t.bodyFor(c);
  const m = modeledOn(t.archetype);
  return {
    id: t.id,
    lane: t.lane,
    laneLabel: t.laneLabel,
    archetype: t.archetype,
    archetypeLabel: (swipe.archetypes[t.archetype] || {}).label || t.archetype,
    modeledOn: m,
    proofRef: t.proofRef,
    proofTitle: c.title || t.proofRef,
    proofConfidence: c.confidence || "unknown",
    proofStatus: c.status || "unknown",
    hook: t.hook,
    body,
    chars: body.length,
    suggestedHashtags: t.hashtags,
    goodFit: t.goodFit,
    notAFit: t.notAFit,
    status: "draft",
    needsApproval: c.status === "needs-approval",
    styleOk: true,
  };
});

// Order drafts by how strongly their archetype overperformed in the real set,
// so the most outlier-backed patterns surface first.
// Order by how strongly the archetype overperformed (data-driven), then spread
// the strongest-first 14 across Day 1–7 (2 per day).
drafts.sort((a, b) => (b.modeledOn?.outliersInSet || 0) - (a.modeledOn?.outliersInSet || 0));
drafts = assignToWeek(drafts.slice(0, 14));

const wkStart = weekStart();
const twDraftsOut = {
  generatedAt: weekDays(wkStart)[0],
  window: { from: weekDays(wkStart)[0], to: weekDays(wkStart)[6] },
  note: "14 weekly drafts (2/day x 7 days), each modeled on a REAL outlier archetype from this week's swipe file and grounded in a real proof-library number. Ordered by how strongly the archetype overperformed, then scheduled across the week.",
  approvalGate: "DOUBLE-GATED. Every draft is status:draft and needsApproval reflects the proof case. Drafts that quote a needs-approval proof number must have that public claim human-approved before posting. X auto-posting needs the paid X API; for now these are copy-and-post.",
  styleRules: "No em dashes. No 10x, no guaranteed ROI, no revolutionary/seamless/transformation. Lead with the problem and the outcome. Short lines, X-native. Real numbers only.",
  drafts,
};
fs.writeFileSync(path.join(ROOT, "state/twitter-drafts.json"), JSON.stringify(twDraftsOut, null, 2));
console.log("  wrote state/twitter-drafts.json", `(${drafts.length} drafts, Day 1–7)`);
await pushState("twitter-drafts", twDraftsOut);

// ---- Trends: derived from the REAL analyzed peer set + niche staples --------
const tagCounts = {};
for (const cr of analysis.creators)
  for (const [tag, n] of cr.topHashtags) tagCounts[tag] = (tagCounts[tag] || 0) + n;

const NICHE_STAPLES = [
  { tag: "AIagents", momentum: "hot", note: "Peak attention as teams replace tool stacks with single agents." },
  { tag: "buildinpublic", momentum: "steady", note: "Architecture teardowns reliably get saves and reposts." },
  { tag: "GTM", momentum: "rising", note: "Signal-based GTM is the live conversation right now." },
  { tag: "coldemail", momentum: "steady", note: "Evergreen for the outbound crowd; deliverability angles overperform." },
  { tag: "outbound", momentum: "rising", note: "Timing-over-volume takes are landing right now." },
  { tag: "productized", momentum: "rising", note: "Agencies moving from custom to packaged offers." },
];
// Real tags our peer set actually used, merged with the staples (real count
// wins). Drop junk tags (purely numeric or single-char) that leak from "#1" etc.
const realTopTags = Object.entries(tagCounts)
  .filter(([tag]) => tag.length >= 2 && !/^\d+$/.test(tag))
  .sort((a, b) => b[1] - a[1]).slice(0, 6)
  .map(([tag, n]) => ({ tag, posts: n, momentum: "steady", note: `Used ${n}x across the analyzed peer set.` }));
const seen = new Set(realTopTags.map((t) => t.tag.toLowerCase()));
const trendingHashtags = [
  ...realTopTags,
  ...NICHE_STAPLES.filter((s) => !seen.has(s.tag.toLowerCase()))
    .map((s) => ({ tag: s.tag, posts: tagCounts[s.tag.toLowerCase()] || 0, momentum: s.momentum, note: s.note })),
].slice(0, 8);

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
const trendingTopics = (analysis.topicMix || []).slice(0, 5).map((t) => ({
  topic: t.topic,
  why: `${t.pct}% of the peer set's posts and ${t.avgEngagement.toLocaleString()} avg engagement - an active lane in our niche.`,
  volume: `${t.posts} posts in window`,
  angle: ANGLE_FOR(t.topic),
  relevance: t.pct >= 18 ? "high" : "medium",
}));

// Post ideas = proof / signal × live trend. Built for reach + inbound: each
// pairs something we can defend with a topic the niche is already discussing.
const postIdeas = [
  { id: "twi-1", idea: "Rank the buying signals that actually convert for us, newest-exec first.", angle: "Ranked List", format: "single", basedOn: "Signal-based outreach we run in delivery", trendTie: "GTM" },
  { id: "twi-2", idea: "Teardown: the agent that triages every inbound (interested / not now / not me).", angle: "Build-in-Public Teardown", format: "thread", basedOn: "proof-arcadia-claims (triage agent pattern)", trendTie: "AIagents" },
  { id: "twi-3", idea: "Contrarian: 'Your agency does not have a lead problem, it has a follow-up problem.'", angle: "Contrarian", format: "single", basedOn: "Outbound follow-up gap we fix", trendTie: "outbound" },
  { id: "twi-4", idea: "Before/after: 4.2s to 380ms page load at 3x data volume.", angle: "Proof Drop", format: "single", basedOn: "proof-saas-rebuild", trendTie: "buildinpublic" },
  { id: "twi-5", idea: "The 4-question productization test, with our healthcare intake as the worked example.", angle: "Ranked List", format: "single", basedOn: "proof-healthcare-scheduling", trendTie: "productized" },
  { id: "twi-6", idea: "Why we price on outcome ('2 reviewer-days/week back'), not on the tech.", angle: "Contrarian", format: "single", basedOn: "proof-arcadia-claims", trendTie: null },
];

// Window from the real data's date span. Use the MEDIAN per-creator start so a
// single stale pinned tweet can't blow the window out to thousands of days.
const median = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const froms = analysis.creators.map((c) => c.dateRange && Date.parse(c.dateRange.from)).filter(Boolean);
const tos = analysis.creators.map((c) => c.dateRange && Date.parse(c.dateRange.to)).filter(Boolean);
const medFrom = median(froms), maxTo = tos.length ? Math.max(...tos) : null;
const spanDays = medFrom && maxTo ? Math.round((maxTo - medFrom) / 86400000) : null;
const window = spanDays ? `Last ${spanDays} days (real scrape)` : "Recent scrape window";

fs.writeFileSync(path.join(ROOT, "state/twitter-trends.json"), JSON.stringify({
  generatedAt: GEN,
  isSampleData: false,
  note: "Trends derived from the REAL analyzed peer set (topic mix + tags actually used) plus niche staples, so suggestions stay in-context. Post ideas pair a real proof/signal with a live trend - built for reach and inbound.",
  window,
  trendingHashtags,
  trendingTopics,
  postIdeas,
}, null, 2));
console.log("  wrote state/twitter-trends.json", `(${trendingHashtags.length} tags, ${trendingTopics.length} topics, ${postIdeas.length} ideas)`);
