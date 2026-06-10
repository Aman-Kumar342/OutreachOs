import { Annotation, StateGraph, START, END } from "@langchain/langgraph";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";

const LeadDiscoveryState = Annotation.Root({
  orgId: Annotation<string>,
  companyName: Annotation<string>,
  industry: Annotation<string | null>,
  employeeCount: Annotation<number | null>,
  hasWebsite: Annotation<boolean>,
  socials: Annotation<Record<string, string | null>>,
  currentTier: Annotation<string>,
  currentConfidence: Annotation<number>,
  // Output
  refinedTier: Annotation<string>,
  tierRationale: Annotation<string>,
  qualityScore: Annotation<number>,
});

const SYSTEM = `You are a lead classification specialist for an AI automation agency.
A deterministic classifier already assigned a tier but with LOW confidence.
Re-evaluate using all available signals and assign the correct tier.

Tiers:
- A: Established (5-200 emp, dental/law/HVAC/medical/real estate/marketing agencies)
- B: Small business (1-20 emp, consultants, coaches, accountants, recruiters)
- C: Solopreneur (1 person, creators, YouTubers, newsletters, course creators)
- D: No website (any business without an online presence)

Respond as JSON: { "refinedTier": "A|B|C|D", "tierRationale": "...", "qualityScore": 0-100 }`;

function createRefineNode(model: BaseChatModel) {
  return async (state: typeof LeadDiscoveryState.State) => {
    const res = await model.invoke([
      new SystemMessage(SYSTEM),
      new HumanMessage(`Company: ${state.companyName}
Industry: ${state.industry ?? "unknown"}
Employees: ${state.employeeCount ?? "unknown"}
Has website: ${state.hasWebsite}
Socials: ${JSON.stringify(state.socials ?? {})}
Current tier: ${state.currentTier} (confidence: ${state.currentConfidence})

Re-classify this lead.`),
    ]);
    try {
      const text = typeof res.content === "string" ? res.content : JSON.stringify(res.content);
      return JSON.parse(text.match(/\{[\s\S]*\}/)![0]);
    } catch {
      return { refinedTier: state.currentTier, tierRationale: "LLM parse failed", qualityScore: 30 };
    }
  };
}

export function buildLeadDiscoveryGraph(model: BaseChatModel) {
  return new StateGraph(LeadDiscoveryState)
    .addNode("refine", createRefineNode(model))
    .addEdge(START, "refine")
    .addEdge("refine", END)
    .compile();
}
