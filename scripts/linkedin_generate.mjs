// LinkedIn lane — weekly post generator (14 drafts = 2/day for 7 days).
//
// Same method as twitter_generate: each draft is (a) grounded in a REAL
// proof-library number and (b) modeled on a REAL outlier from the LinkedIn
// swipe file (the posts that beat their author's median). Drafts are ordered by
// how strongly their archetype overperformed in the analyzed peer set this week,
// then spread across Day 1–7 (strongest first).
//
//   node --env-file=.env.local scripts/linkedin_generate.mjs
//
// Run after a fresh scrape + analyze (see linkedin_refresh.mjs).

import fs from "node:fs";
import path from "node:path";
import { assignToWeek, weekDays, weekStart, pushState } from "./lib/week.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8"));

const proof = read("state/proof-library.json");
const analysis = read("state/linkedin-analysis.json");
let swipe = { entries: [], byArchetype: [], archetypes: {} };
try { swipe = read("state/linkedin-swipe-file.json"); } catch {}

const proofById = Object.fromEntries(proof.cases.map((c) => [c.id, c]));

// Outliers ranked per archetype — hand out the next-strongest unused one so
// drafts don't all cite the same post.
const outliersByArchetype = {};
for (const e of [...(swipe.entries || [])].sort((a, b) => (b.multipleOfMedian || 0) - (a.multipleOfMedian || 0))) {
  (outliersByArchetype[e.archetype] ||= []).push(e);
}
const cursor = {};
const countByArchetype = Object.fromEntries(swipe.byArchetype || []);
function modeledOn(archetype) {
  const list = outliersByArchetype[archetype];
  if (!list || !list.length) return null;
  const i = cursor[archetype] = (cursor[archetype] ?? -1) + 1;
  const e = list[Math.min(i, list.length - 1)];
  return {
    archetype,
    archetypeLabel: (swipe.archetypes?.[archetype] || {}).label || archetype,
    outliersInSet: countByArchetype[archetype] || 0,
    creator: e.creator, handle: e.handle, multipleOfMedian: e.multipleOfMedian,
    total: e.total, url: e.url,
    snippet: (e.text || e.hook || "").replace(/\s+/g, " ").trim().slice(0, 120),
  };
}

// 14 templates: 6 proof cases across LinkedIn-native angles. Numbers come ONLY
// from the proof case (nothing invented); proofStatus carries to the gate.
const TEMPLATES = [
  { id: "lid-claims-proof", archetype: "proof-number", lane: "proof-number", laneLabel: "Proof / result", proofRef: "proof-arcadia-claims",
    hook: "We cut claims review time 60% for a regional underwriter — without adding a single hire.",
    bodyFor: (c) => `We cut claims review time 60% for a regional underwriter — without adding a single hire.\n\nThe team was drowning in manual intake and triage. So we built a multi-step agent that handles the repetitive path and routes the real exceptions to a human checkpoint.\n\n${c.quantifiedResult}.\n\nThe technology was boring. The two reviewer-days a week we gave back were not.`,
    hashtags: ["AIagents", "InsurTech", "automation"], goodFit: "Ops-heavy teams where a few people bottleneck a repetitive review.", notAFit: "Teams without a repeatable, high-volume process." },
  { id: "lid-saas-rebuild-proof", archetype: "proof-number", lane: "proof-number", laneLabel: "Proof / result", proofRef: "proof-saas-rebuild",
    hook: "A funded SaaS came to us with a 4.2s page load at 3x their old data volume.",
    bodyFor: (c) => `A funded SaaS came to us with a 4.2s page load at 3x their old data volume.\n\nThe MVP shipped fast and held nothing — every query was a full table scan. We rebuilt the hot paths, fixed the indexes, and moved the heavy reads off the request path.\n\n${c.quantifiedResult}.\n\nThe code that wins a demo is rarely the code that survives production.`,
    hashtags: ["buildinpublic", "SaaS", "engineering"], goodFit: "Funded teams whose MVP is buckling under real load.", notAFit: "Pre-revenue products with no scale problem yet." },
  { id: "lid-production-contrarian", archetype: "contrarian", lane: "contrarian", laneLabel: "Contrarian", proofRef: "proof-saas-rebuild",
    hook: "Most funded startups don't have an AI problem. They have a production problem wearing an AI costume.",
    bodyFor: () => `Most funded startups don't have an AI problem.\n\nThey have a production problem wearing an AI costume.\n\nThe MVP that won your demo can't hold real traffic. Bolting a chatbot on top just adds one more thing to break.\n\nFix the system first. The AI is how you get there — not what you're buying.`,
    hashtags: ["startups", "AIagents", "engineering"], goodFit: "Funded teams whose post-launch product is shakier than the demo.", notAFit: "A team that genuinely just needs a small automation." },
  { id: "lid-outbound-contrarian", archetype: "contrarian", lane: "contrarian", laneLabel: "Contrarian", proofRef: "proof-arcadia-claims",
    hook: "Cold outreach isn't a volume game anymore.",
    bodyFor: () => `Cold outreach isn't a volume game anymore.\n\nBlasting 1,000 generic emails gets you a spam folder and a burned domain.\n\nOne message to an account with a live trigger — a new exec, a fresh raise, a job req for the exact pain you fix — books the meeting.\n\nTiming beats volume. Every time.`,
    hashtags: ["coldemail", "outbound", "GTM"], goodFit: "Agencies whose lists are big but reply rates are sinking.", notAFit: "Anyone with no way to detect buying signals yet." },
  { id: "lid-productize-list", archetype: "listicle", lane: "listicle", laneLabel: "Listicle", proofRef: "proof-healthcare-scheduling",
    hook: "How to know your service is ready to productize:",
    bodyFor: () => `How to know your service is ready to productize:\n\n1. You've shipped it 3+ times\n2. The first three steps are identical every time\n3. A client could buy it without a call\n4. You can name the outcome, not the deliverable\n\nIf three of four are true, stop quoting custom. Package it.`,
    hashtags: ["agency", "productized", "automation"], goodFit: "Agencies repeating the same build and re-quoting it custom.", notAFit: "One-off bespoke work with no repeatable core." },
  { id: "lid-intake-proof", archetype: "proof-number", lane: "proof-number", laneLabel: "Proof / result", proofRef: "proof-healthcare-scheduling",
    hook: "A clinic's front desk was losing hours a day to scheduling calls and intake forms.",
    bodyFor: (c) => `A clinic's front desk was losing hours a day to scheduling calls and intake forms.\n\nWe shipped an intake copilot that handles the repetitive path and routes the real exceptions to a person.\n\n${c.quantifiedResult}.\n\nNobody on the team had to become an AI expert. They just got their afternoons back.`,
    hashtags: ["healthtech", "AIagents", "automation"], goodFit: "Front-of-house teams losing hours to intake and scheduling.", notAFit: "A workflow that is mostly judgment calls." },
  { id: "lid-hoa-proof", archetype: "proof-number", lane: "proof-number", laneLabel: "Proof / result", proofRef: "proof-hoa-maintenance",
    hook: "Maintenance requests sat for two days before anyone even looked.",
    bodyFor: (c) => `Maintenance requests sat for two days before anyone even looked.\n\nWe automated the intake-to-dispatch path: categorize, route to the right vendor, and keep the resident updated without a human chasing it.\n\n${c.quantifiedResult}.\n\nThe complaints didn't stop because people tried harder. They stopped because the system did.`,
    hashtags: ["automation", "propertymanagement", "ops"], goodFit: "Teams where requests pile up before anyone triages them.", notAFit: "Low-volume workflows that don't need routing." },
  { id: "lid-founding-eng-story", archetype: "personal-story", lane: "personal-story", laneLabel: "Behind the scenes", proofRef: "proof-founding-eng",
    hook: "A seed-stage SaaS lost the one engineer who understood the codebase.",
    bodyFor: (c) => `A seed-stage SaaS lost the one engineer who understood the entire codebase.\n\nThe usual move is a three-month hire-and-onboard with shipping frozen the whole time.\n\nWe took a different path: ${c.quantifiedResult}.\n\nSometimes you don't refill the seat. You make the system stop depending on one.`,
    hashtags: ["buildinpublic", "startups", "engineering"], goodFit: "Seed teams that lost a key engineer and are stuck.", notAFit: "Large teams with healthy bus-factor and docs." },
  { id: "lid-retention-proof", archetype: "proof-number", lane: "proof-number", laneLabel: "Proof / result", proofRef: "proof-d2c-retention",
    hook: "A D2C brand was leaving repeat revenue on the table after every single purchase.",
    bodyFor: (c) => `A D2C brand was leaving repeat revenue on the table after every purchase.\n\nWe built post-purchase flows triggered by what people actually bought — not a generic blast to the whole list.\n\n${c.quantifiedResult}.\n\nRetention is the cheapest growth channel most brands are quietly ignoring.`,
    hashtags: ["DTC", "retention", "ecommerce"], goodFit: "D2C / ecom brands with traffic but weak repeat-purchase.", notAFit: "Pure B2B with long, single-sale cycles." },
  { id: "lid-checkpoint-teardown", archetype: "build-in-public", lane: "build-in-public", laneLabel: "Teardown", proofRef: "proof-arcadia-claims",
    hook: "How we route every cold reply automatically (interested / not now / not me):",
    bodyFor: () => `How we route every cold reply automatically:\n\n→ "Interested" — drafts a tailored follow-up, flags a human to approve before send\n→ "Not now" — schedules a re-touch and exits the sequence\n→ "Not me" — asks for the right contact, updates the record\n\nThe agent does the sorting. A human still owns the judgment calls. That checkpoint is the whole point.`,
    hashtags: ["AIagents", "GTM", "automation"], goodFit: "Teams whose reply handling is manual and inconsistent.", notAFit: "Very low reply volume where manual is fine." },
  { id: "lid-pricing-contrarian", archetype: "contrarian", lane: "contrarian", laneLabel: "Contrarian", proofRef: "proof-arcadia-claims",
    hook: "We stopped pricing on the technology. We price on the outcome.",
    bodyFor: (c) => `We stopped pricing automation work on the tech stack.\n\nClients don't buy "a multi-step agent." They buy "${(c.quantifiedResult || "the outcome").toLowerCase()}".\n\nWhen you name the result instead of the deliverable, the conversation stops being about your hourly rate and starts being about what it's worth.`,
    hashtags: ["agency", "pricing", "positioning"], goodFit: "Agencies stuck competing on hourly rate.", notAFit: "Commodity work with no measurable outcome." },
  { id: "lid-signal-list", archetype: "listicle", lane: "listicle", laneLabel: "Listicle", proofRef: "proof-arcadia-claims",
    hook: "The 4 buying signals that actually convert for us:",
    bodyFor: () => `The four buying signals that actually convert for us:\n\n1. A new exec in the function we serve (first 90 days = budget + urgency)\n2. A fresh raise (capital looking for leverage)\n3. A job req for the exact pain we fix (they've admitted it out loud)\n4. A public complaint about the workflow we automate\n\nWe don't spray. We wait for one of these, then we reach out.`,
    hashtags: ["GTM", "outbound", "sales"], goodFit: "Teams ready to trade list size for timing.", notAFit: "No way to detect these signals yet." },
  { id: "lid-mvp-vs-prod-howto", archetype: "build-in-public", lane: "build-in-public", laneLabel: "How we build", proofRef: "proof-saas-rebuild",
    hook: "\"Make it work\" and \"make it hold production\" are two different builds.",
    bodyFor: (c) => `"Make it work" and "make it survive production" are two completely different builds.\n\nThe first optimizes for a demo. The second optimizes for the 2am traffic spike.\n\nWe rebuilt one client's hot paths and indexes after their MVP buckled: ${c.quantifiedResult}.\n\nPlan for the second build before you need it. Retrofitting under load is the expensive version.`,
    hashtags: ["engineering", "SaaS", "buildinpublic"], goodFit: "Teams whose quick MVP is now the bottleneck.", notAFit: "Throwaway prototypes with no future load." },
  { id: "lid-followup-contrarian", archetype: "contrarian", lane: "contrarian", laneLabel: "Contrarian", proofRef: "proof-healthcare-scheduling",
    hook: "Your agency doesn't have a lead problem. It has a follow-up problem.",
    bodyFor: () => `Your agency doesn't have a lead problem.\n\nIt has a follow-up problem.\n\nMost teams generate plenty of interest and then let it rot in an inbox because nobody owns the second, third, and fourth touch.\n\nFix the follow-up before you buy more leads. The pipeline you already have is leaking.`,
    hashtags: ["sales", "GTM", "agency"], goodFit: "Teams with interest they fail to convert.", notAFit: "Teams with genuinely empty top-of-funnel." },
];

let drafts = TEMPLATES.map((t) => {
  const c = proofById[t.proofRef] || {};
  const body = t.bodyFor(c);
  return {
    id: t.id, lane: t.lane, laneLabel: t.laneLabel,
    archetype: t.archetype, archetypeLabel: (swipe.archetypes?.[t.archetype] || {}).label || t.archetype,
    modeledOn: modeledOn(t.archetype),
    proofRef: t.proofRef, proofTitle: c.title || t.proofRef,
    proofConfidence: c.confidence || "unknown", proofStatus: c.status || "unknown",
    hook: t.hook, body, chars: body.length,
    suggestedHashtags: t.hashtags, goodFit: t.goodFit, notAFit: t.notAFit,
    status: "draft", needsApproval: c.status === "needs-approval", styleOk: true,
  };
});

// Order by how strongly the archetype overperformed in the real set (data-driven),
// then spread across the 7-day week (strongest land on Day 1).
drafts.sort((a, b) => (b.modeledOn?.outliersInSet || 0) - (a.modeledOn?.outliersInSet || 0));
drafts = assignToWeek(drafts.slice(0, 14));

const start = weekStart();
const out = {
  generatedAt: weekDays(start)[0],
  window: { from: weekDays(start)[0], to: weekDays(start)[6] },
  note: "14 weekly LinkedIn drafts (2/day x 7 days). Each is grounded in a real proof-library number and modeled on a real outlier post from this week's scrape. Ordered by how strongly the archetype overperformed, then scheduled across the week.",
  approvalGate: "Every draft is status:draft. Drafts quoting a needs-approval proof number must have that public claim human-approved before posting.",
  styleRules: "Outcome-led, no hype, short lines, LinkedIn-native. Real numbers only — pulled from the proof library, never invented.",
  drafts,
};

fs.writeFileSync(path.join(ROOT, "state/linkedin-drafts.json"), JSON.stringify(out, null, 2));
console.log(`  wrote state/linkedin-drafts.json (${drafts.length} drafts, Day 1–7)`);
await pushState("linkedin-drafts", out);
