import { Annotation, StateGraph, START, END } from "@langchain/langgraph";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";

const ICPState = Annotation.Root({
  orgId: Annotation<string>,
  tier: Annotation<string>,
  industries: Annotation<Array<string>>,
  buyerPersonas: Annotation<Array<Record<string, unknown>>>,
  painPoints: Annotation<Array<string>>,
  buyingTriggers: Annotation<Array<string>>,
  objections: Annotation<Array<Record<string, unknown>>>,
  serviceOpportunities: Annotation<Array<string>>,
});

const SYSTEM = `You are an ICP (Ideal Customer Profile) strategist for an AI automation agency.
For the given tier, generate buyer personas, pain points, buying triggers, common objections
with rebuttals, and service opportunities the agency can sell.

Respond as JSON:
{
  "buyerPersonas": [{"role":"...","goals":"...","dayInLife":"..."}],
  "painPoints": ["..."],
  "buyingTriggers": ["..."],
  "objections": [{"objection":"...","rebuttal":"..."}],
  "serviceOpportunities": ["..."]
}`;

function createICPNode(model: BaseChatModel) {
  return async (state: typeof ICPState.State) => {
    const res = await model.invoke([
      new SystemMessage(SYSTEM),
      new HumanMessage(`Tier: ${state.tier}\nIndustries: ${state.industries.join(", ")}\n\nGenerate the ICP profile.`),
    ]);
    try {
      const text = typeof res.content === "string" ? res.content : JSON.stringify(res.content);
      return JSON.parse(text.match(/\{[\s\S]*\}/)![0]);
    } catch { return {}; }
  };
}

export function buildICPGraph(model: BaseChatModel) {
  return new StateGraph(ICPState)
    .addNode("generate", createICPNode(model))
    .addEdge(START, "generate")
    .addEdge("generate", END)
    .compile();
}
