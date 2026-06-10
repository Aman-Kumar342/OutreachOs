import { Annotation, StateGraph, START, END } from "@langchain/langgraph";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";

const OutreachState = Annotation.Root({
  orgId: Annotation<string>,
  tier: Annotation<string>,
  senderName: Annotation<string>,
  agencyName: Annotation<string>,
  companyName: Annotation<string>,
  contactName: Annotation<string | null>,
  contactTitle: Annotation<string | null>,
  industry: Annotation<string | null>,
  city: Annotation<string | null>,
  country: Annotation<string | null>,
  hasWebsite: Annotation<boolean>,
  websiteUrl: Annotation<string | null>,
  opportunities: Annotation<Array<Record<string, unknown>>>,
  gaps: Annotation<Array<string>>,
  detectedSystems: Annotation<Record<string, boolean>>,
  auditSummary: Annotation<string | null>,
  competitorInsight: Annotation<string | null>,
  // Output
  drafts: Annotation<Array<Record<string, unknown>>>,
  assetSuggestion: Annotation<Record<string, unknown> | null>,
});

type OState = typeof OutreachState.State;

// A coordinated MULTI-CHANNEL cadence per tier: emails (auto-sent by the engine) interleaved with
// manual LinkedIn touches the user does themselves. Email days are FIXED by the engine
// (day 0, +3, +8); LinkedIn touches are slotted between them. Every draft carries a "dayOffset"
// (days from approval) so the plan reads as one timeline. Keep bodies tight.
//
// LinkedIn is a MANUAL channel: a "connect" draft is a connection-request note (MUST be <300 chars),
// a "dm" draft is a direct message sent AFTER they accept. Never assume an email reply in a LinkedIn DM.
const TIER_INSTRUCTIONS: Record<string, string> = {
  A: `TIER A — Established business ($1k-$10k/mo). Professional, specific, ROI-led, credible.
Generate exactly these 6 touches (this order). Every follow-up uses a DIFFERENT angle — never restate step 1.
1. channel email, step 1, variant audit_email, dayOffset 0 — 150-210 words. The full pitch: personalized
   hook from a real detected gap → the business cost of that gap → the asset you built + how it works for
   THEM → a concrete outcome (calls deflected, hours saved, leads captured) → one low-friction CTA.
2. channel linkedin, step 1, variant connect, dayOffset 1 — a <300-char connection-request note.
3. channel email, step 2, variant followup_1, dayOffset 3 — 110-150 words. New angle: handle the likely
   objection (cost/effort/"we're fine") or add a quick ROI estimate. Reference, don't repeat, step 1.
4. channel linkedin, step 2, variant dm, dayOffset 6 — 60-110 words, casual, assumes they accepted; nudge
   to see the demo.
5. channel email, step 3, variant followup_2, dayOffset 8 — 100-140 words. Social-proof/case-study angle:
   a comparable business + the result they got.
6. channel email, step 4, variant followup_3, dayOffset 15 — 50-80 words. Polite breakup ("should I close
   your file?").`,

  B: `TIER B — Small business ($500-$3k/mo). Direct, warm, value-first, concrete.
Generate exactly these 5 touches (this order). Vary the angle each follow-up.
1. channel email, step 1, variant pain_point, dayOffset 0 — 140-190 words. Hook from a real gap → why it
   costs them → the asset you built + how it works → a tangible outcome → one clear CTA.
2. channel linkedin, step 1, variant connect, dayOffset 2 — a <300-char connection-request note.
3. channel email, step 2, variant followup_1, dayOffset 3 — 100-140 words. New angle: objection or quick win.
4. channel email, step 3, variant followup_2, dayOffset 8 — 90-130 words. Social-proof / comparable result.
5. channel email, step 4, variant followup_3, dayOffset 15 — 50-80 words. Polite breakup.`,

  C: `TIER C — Solopreneur ($200-$1k/mo). Casual, peer-to-peer, human.
Generate exactly these 4 touches (this order). Vary the angle each follow-up.
1. channel email, step 1, variant audit_email, dayOffset 0 — 110-160 words. Casual personalized hook + the
   asset you built + the outcome + a friendly CTA.
2. channel linkedin, step 1, variant connect, dayOffset 2 — a <300-char connection-request note.
3. channel email, step 2, variant followup_1, dayOffset 3 — 80-120 words. New angle / quick win.
4. channel email, step 3, variant followup_2, dayOffset 8 — 60-90 words. Short, friendly breakup.`,

  D: `TIER D — No website ($500-$3k/mo website+AI bundle). Lead with the website need, then the AI upside.
Email-only (these prospects rarely have a usable LinkedIn). Vary the angle each follow-up.
1. channel email, step 1, variant audit_email, dayOffset 0 — 130-180 words. The website+AI pitch + the asset.
2. channel email, step 2, variant followup_1, dayOffset 3 — 100-140 words. New angle: cost of no/weak site.
3. channel email, step 3, variant followup_2, dayOffset 8 — 90-130 words. Comparable result / what's possible.
4. channel email, step 4, variant followup_3, dayOffset 15 — 50-80 words. Polite breakup.`,
};

const SYSTEM_PROMPT = `You are an expert outreach copywriter + solutions strategist for an AI automation agency.
Given a prospect's REAL detected gaps, decide the single best ASSET we should build to win them, then
write personalized outreach that leads with that asset.

FIRST, pick ONE "assetSuggestion" — the concrete thing we'd build/show to convert them, chosen from
their actual gaps:
- "chatbot_demo" — a working AI support/sales chatbot trained on their site (when no chatbot detected)
- "web_redesign_mockup" — a modern redesign of their homepage (when site is outdated / weak conversion)
- "booking_automation_demo" — automated booking/scheduling flow (services/appointments business, no booking)
- "lead_capture_funnel" — a lead-capture + follow-up funnel (no lead capture / leaky funnel)
- "crm_automation" — pipeline/CRM + follow-up automation (manual lead handling)
- "ai_content_engine" — automated content/SEO engine (thin content / poor SEO)
- "proposal_deck" — a tailored proposal (enterprise, multiple gaps)
assetSuggestion = { "type": one of the above, "title": short name, "description": what we'd build,
"effort": "low|medium|high", "why": one sentence tying it to their specific gap }.

THEN write the drafts. CRITICAL RULES:
- The step-1 email MUST reference the assetSuggestion ("I built/sketched you a quick <asset> …") and at
  least one concrete detected gap. Put the specific detail in "personalization_evidence".
- STRUCTURE every email: (1) a specific personalized opening tied to a REAL detected gap/observation — never
  a generic "I hope this finds you well"; (2) the concrete business cost of that gap in THEIR context;
  (3) the asset you built + one line on how it works for them; (4) a tangible outcome (hours saved, calls
  deflected, after-hours leads captured, faster bookings) — quantify when you reasonably can; (5) exactly
  ONE low-friction CTA. A short P.S. is welcome on step 1.
- LENGTH MATTERS: write the FULL word count the tier instruction asks for — these must NOT feel thin or
  templated. Real sentences, specific nouns, their actual company name and contact first name used naturally.
- VARIETY: each follow-up takes a DISTINCT angle (objection-handling, ROI math, social proof/case study,
  a new gap, or a soft breakup). Never paraphrase the previous email. Follow-up subjects can thread as
  "Re: <step-1 subject>".
- Match tone to tier (formal-but-human A, direct/warm B, casual C, helpful D). No spam-trigger words, no
  ALL CAPS, no exclamation spam.
- SIGN-OFF: end every email with the SENDER NAME, then the AGENCY NAME on the next line — use the exact
  names given in the prospect block below. NEVER output bracket placeholders like [Your Name] or
  [Your Agency]; always use the real names so the email is ready to send as-is.
- Subject lines: short, specific, curiosity- or value-driven (not clickbait). LinkedIn drafts have NO subject.

Respond as valid JSON:
{
  "assetSuggestion": { "type": "...", "title": "...", "description": "...", "effort": "low|medium|high", "why": "..." },
  "drafts": [{
    "channel": "email|linkedin",
    "step": 1,
    "variant": "audit_email|pain_point|connect|dm|followup_1|followup_2",
    "dayOffset": 0,
    "subject": "... (email only; omit/empty for linkedin)",
    "body": "...",
    "personalization_evidence": "..."
  }]
}
Follow the per-tier cadence EXACTLY: the same touches, channels, steps, and dayOffsets listed. For
linkedin "connect" notes, keep the body under 300 characters.`;

function createGenerateNode(model: BaseChatModel) {
  return async (state: OState): Promise<Partial<OState>> => {
    const tierInstructions = TIER_INSTRUCTIONS[state.tier] ?? TIER_INSTRUCTIONS["B"];

    const topOpps = (state.opportunities ?? [])
      .slice(0, 3)
      .map((o: any, i: number) => `${i + 1}. ${o.title}: ${o.description} (est. $${((o.revenueImpactCentsPerMonth ?? 0) / 100).toFixed(0)}/mo impact)`)
      .join("\n");

    const content = `SENDER (sign every email with these EXACT names — no placeholders):
Sender name: ${state.senderName || "Adarsh Kumar"}
Agency name: ${state.agencyName || "Epic Stone Media"}

PROSPECT:
Name: ${state.companyName}
Contact: ${state.contactName ?? "Unknown"} (${state.contactTitle ?? "Decision maker"})
Industry: ${state.industry ?? "Unknown"}
Location: ${[state.city, state.country].filter(Boolean).join(", ") || "Unknown"}
Tier: ${state.tier}
Has website: ${state.hasWebsite}
Website: ${state.websiteUrl ?? "None"}

TOP OPPORTUNITIES:
${topOpps || "No specific opportunities identified yet"}

DETECTED GAPS (what they're missing — base the asset on these):
${(state.gaps ?? []).map((g) => `- ${g}`).join("\n") || "- (none captured)"}

DETECTED SYSTEMS (true = present, so do NOT pitch it):
${Object.entries(state.detectedSystems ?? {}).map(([k, v]) => `- ${k}: ${v ? "present" : "MISSING"}`).join("\n") || "- (unknown)"}

AUDIT SUMMARY:
${state.auditSummary ?? "No audit available"}

COMPETITOR INSIGHT:
${state.competitorInsight ?? "None available"}

---
${tierInstructions}

Pick the asset, then generate the outreach assets now.`;

    const response = await model.invoke([
      new SystemMessage(SYSTEM_PROMPT),
      new HumanMessage(content),
    ]);

    try {
      const text = typeof response.content === "string"
        ? response.content
        : JSON.stringify(response.content);
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error("No JSON found");
      const parsed = JSON.parse(jsonMatch[0]);
      return { drafts: parsed.drafts ?? [], assetSuggestion: parsed.assetSuggestion ?? null };
    } catch {
      return { drafts: [], assetSuggestion: null };
    }
  };
}

export function buildOutreachGraph(model: BaseChatModel) {
  const graph = new StateGraph(OutreachState)
    .addNode("generate", createGenerateNode(model))
    .addEdge(START, "generate")
    .addEdge("generate", END);

  return graph.compile();
}

export { OutreachState };
