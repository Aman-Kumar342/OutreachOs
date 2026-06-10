import { Annotation, StateGraph, START, END } from "@langchain/langgraph";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";

const AIOpportunityState = Annotation.Root({
  orgId: Annotation<string>,
  tier: Annotation<string>,
  companyName: Annotation<string>,
  industry: Annotation<string | null>,
  hasWebsite: Annotation<boolean>,
  detectedSystems: Annotation<Record<string, boolean>>,
  websiteFindings: Annotation<Record<string, unknown>>,
  buyingSignals: Annotation<Array<string>>,
  // Output
  opportunities: Annotation<Array<Record<string, unknown>>>,
  totalRevenueImpactCents: Annotation<number>,
  aiOpportunityScore: Annotation<number>,
});

type OState = typeof AIOpportunityState.State;

const SYSTEM_PROMPT = `You are an AI opportunity analyst for an AI automation agency.
Given a company's detected systems and website analysis, identify specific AI/automation
opportunities the agency can sell.

RULES:
- Detect: missing AI chatbot, missing booking system, missing CRM, missing lead capture,
  missing follow-up automation, manual processes.
- For TIER D (no website): opportunity #1 MUST ALWAYS be "Build website + AI chatbot bundle".
- Each opportunity needs: type, title, description, evidence, estimated monthly revenue
  impact in cents, effort (low/medium/high), confidence (0-1), the tier it fits best,
  and the recommended service the agency should sell.
- Rank by revenue impact descending.
- Be specific to the company's industry.

Respond ONLY as valid JSON:
{
  "opportunities": [{
    "type": "missing_chatbot|missing_booking|missing_crm|missing_lead_capture|missing_followup|manual_process|website_bundle|other",
    "title": "...",
    "description": "...",
    "evidence": "...",
    "revenueImpactCentsPerMonth": number,
    "effort": "low|medium|high",
    "confidence": number,
    "tierFit": "A|B|C|D",
    "recommendedService": "..."
  }],
  "totalRevenueImpactCents": number,
  "aiOpportunityScore": number
}`;

function createDetectNode(model: BaseChatModel) {
  return async (state: OState): Promise<Partial<OState>> => {
    const systemsStr = Object.entries(state.detectedSystems ?? {})
      .map(([k, v]) => `${k}: ${v ? "PRESENT" : "MISSING"}`)
      .join("\n");

    const content = `Company: ${state.companyName}
Industry: ${state.industry ?? "unknown"}
Tier: ${state.tier}
Has website: ${state.hasWebsite}

Detected systems:
${systemsStr || "No systems data available"}

Website findings:
${JSON.stringify(state.websiteFindings ?? {}, null, 2)}

Buying signals:
${(state.buyingSignals ?? []).join(", ") || "None detected"}

Identify all AI/automation opportunities for this business.`;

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

      let opportunities = parsed.opportunities ?? [];

      // Tier D enforcement: #1 must be website+AI bundle.
      if (state.tier === "D" && !state.hasWebsite) {
        const hasBundle = opportunities.some(
          (o: any) => o.type === "website_bundle",
        );
        if (!hasBundle) {
          opportunities.unshift({
            type: "website_bundle",
            title: "Build website + AI chatbot bundle",
            description: "No website exists. Build a professional site with integrated AI chatbot for 24/7 lead capture.",
            evidence: "Business has no online presence",
            revenueImpactCentsPerMonth: 200000,
            effort: "medium",
            confidence: 0.95,
            tierFit: "D",
            recommendedService: "Website + AI Chatbot Package",
          });
        }
      }

      return {
        opportunities,
        totalRevenueImpactCents: parsed.totalRevenueImpactCents ?? 0,
        aiOpportunityScore: parsed.aiOpportunityScore ?? 50,
      };
    } catch {
      const defaultOpps = state.tier === "D" && !state.hasWebsite
        ? [{
            type: "website_bundle", title: "Build website + AI chatbot bundle",
            description: "No website — maximum greenfield opportunity",
            evidence: "No website detected", revenueImpactCentsPerMonth: 200000,
            effort: "medium", confidence: 0.95, tierFit: "D",
            recommendedService: "Website + AI Chatbot Package",
          }]
        : [];
      return {
        opportunities: defaultOpps,
        totalRevenueImpactCents: 0,
        aiOpportunityScore: state.tier === "D" ? 90 : 40,
      };
    }
  };
}

export function buildAIOpportunityGraph(model: BaseChatModel) {
  const graph = new StateGraph(AIOpportunityState)
    .addNode("detect", createDetectNode(model))
    .addEdge(START, "detect")
    .addEdge("detect", END);

  return graph.compile();
}

export { AIOpportunityState };
