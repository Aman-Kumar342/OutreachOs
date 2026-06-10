import { Annotation, StateGraph, START, END } from "@langchain/langgraph";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";

const NewsletterState = Annotation.Root({
  orgId: Annotation<string>,
  kind: Annotation<string>,
  trendSignals: Annotation<Array<Record<string, unknown>>>,
  industryInsights: Annotation<Array<string>>,
  // Output
  subject: Annotation<string>,
  body: Annotation<string>,
  sections: Annotation<Array<Record<string, unknown>>>,
});

const SYSTEM = `You are an AI industry newsletter writer for an AI automation agency.
Write engaging newsletters that position the agency as a thought leader.
Include AI trends, automation opportunities for different business tiers,
and actionable insights.

Respond as JSON:
{
  "subject": "...",
  "body": "full markdown body",
  "sections": [{"title":"...","content":"...","tier":"A|B|C|D|all"}]
}`;

function createWriteNode(model: BaseChatModel) {
  return async (state: typeof NewsletterState.State) => {
    const res = await model.invoke([
      new SystemMessage(SYSTEM),
      new HumanMessage(`Newsletter type: ${state.kind}\nTrends:\n${JSON.stringify(state.trendSignals?.slice(0, 5) ?? [])}\nInsights:\n${(state.industryInsights ?? []).join("\n")}\n\nWrite the newsletter.`),
    ]);
    try {
      const text = typeof res.content === "string" ? res.content : JSON.stringify(res.content);
      return JSON.parse(text.match(/\{[\s\S]*\}/)![0]);
    } catch { return { subject: "AI Agency Weekly", body: "", sections: [] }; }
  };
}

export function buildNewsletterGraph(model: BaseChatModel) {
  return new StateGraph(NewsletterState)
    .addNode("write", createWriteNode(model))
    .addEdge(START, "write")
    .addEdge("write", END)
    .compile();
}
