import { Annotation, StateGraph, START, END } from "@langchain/langgraph";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";

const CompetitorIntelState = Annotation.Root({
  orgId: Annotation<string>,
  companyName: Annotation<string>,
  industry: Annotation<string | null>,
  city: Annotation<string | null>,
  country: Annotation<string | null>,
  // Output
  competitors: Annotation<Array<Record<string, unknown>>>,
  swot: Annotation<Record<string, unknown>>,
  marketGaps: Annotation<Array<Record<string, unknown>>>,
});

const SYSTEM = `You are a competitive intelligence analyst for an AI automation agency.
Analyze the prospect's competitive landscape: who are their direct competitors,
what services/offers/pricing can you infer, what are the market gaps the agency can exploit?

Respond as JSON:
{
  "competitors": [{"name":"...","domain":"...","services":["..."],"hasAI":bool,"pricing":"..."}],
  "swot": {"strengths":["..."],"weaknesses":["..."],"opportunities":["..."],"threats":["..."]},
  "marketGaps": [{"gap":"...","description":"...","agencyOpportunity":"..."}]
}`;

function createAnalyzeNode(model: BaseChatModel) {
  return async (state: typeof CompetitorIntelState.State) => {
    const res = await model.invoke([
      new SystemMessage(SYSTEM),
      new HumanMessage(`Prospect: ${state.companyName}\nIndustry: ${state.industry ?? "unknown"}\nLocation: ${[state.city, state.country].filter(Boolean).join(", ") || "unknown"}\n\nAnalyze their competitive landscape.`),
    ]);
    try {
      const text = typeof res.content === "string" ? res.content : JSON.stringify(res.content);
      return JSON.parse(text.match(/\{[\s\S]*\}/)![0]);
    } catch { return { competitors: [], swot: {}, marketGaps: [] }; }
  };
}

export function buildCompetitorIntelGraph(model: BaseChatModel) {
  return new StateGraph(CompetitorIntelState)
    .addNode("analyze", createAnalyzeNode(model))
    .addEdge(START, "analyze")
    .addEdge("analyze", END)
    .compile();
}
