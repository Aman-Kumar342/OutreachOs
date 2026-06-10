import { Annotation, StateGraph, START, END } from "@langchain/langgraph";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";

const SocialIntelState = Annotation.Root({
  orgId: Annotation<string>,
  tier: Annotation<string>,
  companyName: Annotation<string>,
  contactName: Annotation<string | null>,
  socials: Annotation<Record<string, string | null>>,
  recentPosts: Annotation<Array<string>>,
  // Output
  contentThemes: Annotation<Array<string>>,
  postingCadence: Annotation<string>,
  tone: Annotation<string>,
  buyingSignals: Annotation<Array<Record<string, unknown>>>,
  founderProfile: Annotation<Record<string, unknown>>,
});

const SYSTEM = `You are a social media intelligence analyst for an AI automation agency.
Analyze the social presence and detect buying signals (hiring, funding complaints,
"we're overwhelmed", new product launches, complaints about manual processes).

Respond as JSON:
{
  "contentThemes": ["..."],
  "postingCadence": "daily|weekly|sporadic|inactive",
  "tone": "professional|casual|thought-leader|sales-heavy",
  "buyingSignals": [{"signal":"...","platform":"...","evidence":"...","strength":"strong|moderate|weak"}],
  "founderProfile": {"role":"...","focus":"...","influence":"low|medium|high"}
}`;

function createAnalyzeNode(model: BaseChatModel) {
  return async (state: typeof SocialIntelState.State) => {
    const res = await model.invoke([
      new SystemMessage(SYSTEM),
      new HumanMessage(`Company: ${state.companyName}\nContact: ${state.contactName ?? "unknown"}\nTier: ${state.tier}\nSocials: ${JSON.stringify(state.socials)}\nRecent posts:\n${(state.recentPosts ?? []).slice(0, 10).join("\n---\n") || "No posts available"}\n\nAnalyze their social intelligence.`),
    ]);
    try {
      const text = typeof res.content === "string" ? res.content : JSON.stringify(res.content);
      return JSON.parse(text.match(/\{[\s\S]*\}/)![0]);
    } catch { return { contentThemes: [], postingCadence: "inactive", tone: "unknown", buyingSignals: [], founderProfile: {} }; }
  };
}

export function buildSocialIntelGraph(model: BaseChatModel) {
  return new StateGraph(SocialIntelState)
    .addNode("analyze", createAnalyzeNode(model))
    .addEdge(START, "analyze")
    .addEdge("analyze", END)
    .compile();
}
