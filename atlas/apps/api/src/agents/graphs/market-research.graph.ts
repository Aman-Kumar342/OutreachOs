import { Annotation, StateGraph, START, END } from "@langchain/langgraph";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";

const MarketResearchState = Annotation.Root({
  orgId: Annotation<string>,
  industries: Annotation<Array<string>>,
  reportKind: Annotation<string>,
  // Output
  signals: Annotation<Array<Record<string, unknown>>>,
  emergingTech: Annotation<Array<string>>,
  industryMovements: Annotation<Array<string>>,
  agencyAngles: Annotation<Array<Record<string, unknown>>>,
  summary: Annotation<string>,
});

const SYSTEM = `You are an AI/SaaS/automation market research analyst for an AI agency.
Produce structured market intelligence. Tag which tier (A/B/C/D) each trend best monetizes.

Respond as JSON:
{
  "signals": [{"title":"...","description":"...","tier":"A|B|C|D","source":"..."}],
  "emergingTech": ["..."],
  "industryMovements": ["..."],
  "agencyAngles": [{"trend":"...","angle":"...","tier":"A|B|C|D"}],
  "summary": "..."
}`;

function createResearchNode(model: BaseChatModel) {
  return async (state: typeof MarketResearchState.State) => {
    const res = await model.invoke([
      new SystemMessage(SYSTEM),
      new HumanMessage(`Industries: ${state.industries.join(", ")}\nReport type: ${state.reportKind}\n\nGenerate market intelligence.`),
    ]);
    try {
      const text = typeof res.content === "string" ? res.content : JSON.stringify(res.content);
      const parsed = JSON.parse(text.match(/\{[\s\S]*\}/)![0]);
      return parsed;
    } catch { return { signals: [], emergingTech: [], industryMovements: [], agencyAngles: [], summary: "Analysis pending" }; }
  };
}

export function buildMarketResearchGraph(model: BaseChatModel) {
  return new StateGraph(MarketResearchState)
    .addNode("research", createResearchNode(model))
    .addEdge(START, "research")
    .addEdge("research", END)
    .compile();
}
