import { Annotation, StateGraph, START, END } from "@langchain/langgraph";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";

const WebsiteAnalysisState = Annotation.Root({
  orgId: Annotation<string>,
  tier: Annotation<string>,
  companyName: Annotation<string>,
  websiteUrl: Annotation<string | null>,
  hasWebsite: Annotation<boolean>,
  industry: Annotation<string | null>,
  // Populated by the fetch node from the LIVE page.
  siteEvidence: Annotation<string | null>,
  detected: Annotation<Record<string, boolean>>,
  fetchOk: Annotation<boolean>,
  // Output fields populated by the analyze node.
  healthScore: Annotation<number>,
  seoScore: Annotation<number>,
  conversionScore: Annotation<number>,
  mobileScore: Annotation<number>,
  aiOpportunityScore: Annotation<number>,
  findings: Annotation<Record<string, unknown>>,
  detectedSystems: Annotation<Record<string, boolean>>,
  opportunities: Annotation<Array<Record<string, unknown>>>,
});

type WState = typeof WebsiteAnalysisState.State;

/**
 * Fetch the live page and extract REAL evidence so the LLM analysis is grounded
 * in what's actually on the site (not guessed from a URL string).
 */
async function extractSiteEvidence(rawUrl: string): Promise<{
  text: string;
  detected: Record<string, boolean>;
  ok: boolean;
}> {
  const url = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
    });
    const html = (await res.text()).slice(0, 250_000);
    const has = (re: RegExp) => re.test(html);

    const detected = {
      chatbot: has(/intercom|drift\.com|tawk\.to|tidio|crisp\.chat|livechat|zendesk|chatbot|gorgias|manychat|landbot/i),
      booking: has(/calendly|acuityscheduling|setmore|appointlet|squarespace-scheduling|booksy|simplybook/i),
      crm: has(/hubspot|salesforce|marketo|pardot|activecampaign/i),
      leadCapture: has(/<form[\s>]|klaviyo|mailchimp|typeform|hubspotform|getresponse/i),
      liveChat: has(/livechatinc|tawk\.to|intercom|drift\.com|crisp\.chat/i),
      analytics: has(/gtag\(|googletagmanager|google-analytics|segment\.com|mixpanel|hotjar|clarity\.ms/i),
      payment: has(/js\.stripe\.com|shopify|paypal|braintree|squareup/i),
    };

    const titleMatch = html.match(/<title[^>]*>([^<]{0,160})<\/title>/i);
    const descMatch = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']{0,200})/i);
    const genMatch = html.match(/<meta[^>]+name=["']generator["'][^>]+content=["']([^"']{0,80})/i);
    const hasViewport = /<meta[^>]+name=["']viewport["']/i.test(html);
    const yearMatch = html.match(/(?:©|&copy;|copyright)[^0-9]{0,12}(20\d{2})/i);
    const platform =
      genMatch?.[1] ??
      (/cdn\.shopify\.com/i.test(html) ? "Shopify" :
       /wp-content|wp-includes/i.test(html) ? "WordPress" :
       /wix\.com|wixstatic/i.test(html) ? "Wix" :
       /squarespace/i.test(html) ? "Squarespace" :
       /webflow/i.test(html) ? "Webflow" : "unknown");

    const text = [
      `HTTP status: ${res.status}`,
      `Title: ${titleMatch?.[1]?.trim() ?? "(none)"}`,
      `Meta description: ${descMatch?.[1]?.trim() ?? "(none)"}`,
      `Platform/generator: ${platform}`,
      `Mobile viewport tag present: ${hasViewport}`,
      `Copyright year on page: ${yearMatch?.[1] ?? "(not found)"}`,
      `Page HTML size: ${Math.round(html.length / 1024)} KB`,
      `Detected systems (from live page source):`,
      ...Object.entries(detected).map(([k, v]) => `  - ${k}: ${v ? "PRESENT" : "absent"}`),
    ].join("\n");

    return { text, detected, ok: res.ok };
  } catch (err) {
    return {
      text: `Could not fetch the site (${err instanceof Error ? err.message : "error"}). Analyze conservatively from the company name + industry.`,
      detected: { chatbot: false, booking: false, crm: false, leadCapture: false, liveChat: false, analytics: false, payment: false },
      ok: false,
    };
  } finally {
    clearTimeout(timer);
  }
}

const SYSTEM_PROMPT = `You are an expert website analyst for an AI automation agency.
You are given REAL EVIDENCE extracted from the live page (detected systems, platform, mobile
viewport, copyright year, title/description). Base your analysis ONLY on this evidence plus your
knowledge of the company/industry — do NOT invent systems that aren't in the evidence.

Your job:
1. Evaluate design/UX, SEO signals, mobile readiness, and lead conversion from the evidence.
   - An old copyright year or a dated platform = lower healthScore (likely outdated).
   - Missing mobile viewport = low mobileScore.
2. Use the detected-systems evidence verbatim for detectedSystems.
3. Score each dimension 0-100.
4. Identify the biggest GAPS as concrete AI/automation opportunities with monthly revenue impact
   (e.g. missing chatbot on a high-traffic store, no booking automation, no lead capture, manual ops).

Respond ONLY as valid JSON:
{
  "healthScore": number, "seoScore": number, "conversionScore": number, "mobileScore": number,
  "aiOpportunityScore": number,
  "findings": { "design": "...", "ux": "...", "seo": "...", "mobile": "...", "outdated": "..." },
  "detectedSystems": { "chatbot": bool, "booking": bool, "crm": bool, "leadCapture": bool, "liveChat": bool, "analytics": bool, "payment": bool },
  "opportunities": [{ "type": "...", "title": "...", "description": "...", "revenueImpactCentsPerMonth": number, "effort": "low|medium|high", "confidence": number }]
}`;

const NO_WEBSITE_PROMPT = `This is a business with NO website.
Company: {companyName}, Industry: {industry}.

Since there is no website:
1. Set all scores to low baselines (5-15) reflecting maximum greenfield opportunity.
2. Set all detectedSystems to false.
3. Set aiOpportunityScore to 95 (greenfield).
4. The #1 opportunity MUST be "Build website + AI chatbot bundle" with high revenue impact.
5. Add 1-2 more industry-relevant opportunities.

Respond as valid JSON with the same structure as the analyst prompt.`;

function createFetchNode() {
  return async (state: WState): Promise<Partial<WState>> => {
    if (!state.hasWebsite || !state.websiteUrl) {
      return { siteEvidence: null, detected: {}, fetchOk: false };
    }
    const { text, detected, ok } = await extractSiteEvidence(state.websiteUrl);
    return { siteEvidence: text, detected, fetchOk: ok };
  };
}

function createAnalyzeNode(model: BaseChatModel) {
  return async (state: WState): Promise<Partial<WState>> => {
    const isNoWebsite = !state.hasWebsite || !state.websiteUrl;

    const userContent = isNoWebsite
      ? NO_WEBSITE_PROMPT
          .replace("{companyName}", state.companyName)
          .replace("{industry}", state.industry ?? "unknown")
      : `Analyze the website for "${state.companyName}" (${state.industry ?? "unknown"} industry, Tier ${state.tier}).
URL: ${state.websiteUrl}

LIVE EVIDENCE EXTRACTED FROM THE PAGE:
${state.siteEvidence}

Provide your analysis as structured JSON, grounded in the evidence above.`;

    const response = await model.invoke([
      new SystemMessage(SYSTEM_PROMPT),
      new HumanMessage(userContent),
    ]);

    try {
      const text = typeof response.content === "string" ? response.content : JSON.stringify(response.content);
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error("No JSON found in response");
      const parsed = JSON.parse(jsonMatch[0]);

      // Trust the regex-detected systems from the live page over the LLM's guess.
      const detectedSystems = isNoWebsite
        ? { chatbot: false, booking: false, crm: false, leadCapture: false, liveChat: false, analytics: false, payment: false }
        : { ...(parsed.detectedSystems ?? {}), ...state.detected };

      return {
        healthScore: parsed.healthScore ?? 10,
        seoScore: parsed.seoScore ?? 10,
        conversionScore: parsed.conversionScore ?? 10,
        mobileScore: parsed.mobileScore ?? 10,
        aiOpportunityScore: parsed.aiOpportunityScore ?? 50,
        findings: parsed.findings ?? {},
        detectedSystems,
        opportunities: parsed.opportunities ?? [],
      };
    } catch {
      return {
        healthScore: isNoWebsite ? 5 : 30,
        seoScore: isNoWebsite ? 5 : 30,
        conversionScore: isNoWebsite ? 5 : 30,
        mobileScore: isNoWebsite ? 5 : 30,
        aiOpportunityScore: isNoWebsite ? 95 : 50,
        findings: { error: "Failed to parse LLM response", evidence: state.siteEvidence ?? null },
        detectedSystems: isNoWebsite
          ? { chatbot: false, booking: false, crm: false, leadCapture: false, liveChat: false, analytics: false, payment: false }
          : state.detected ?? {},
        opportunities: isNoWebsite
          ? [{ type: "website_bundle", title: "Build website + AI chatbot bundle",
               description: "No website exists — greenfield opportunity",
               revenueImpactCentsPerMonth: 200000, effort: "medium", confidence: 0.95 }]
          : [],
      };
    }
  };
}

export function buildWebsiteAnalysisGraph(model: BaseChatModel) {
  const graph = new StateGraph(WebsiteAnalysisState)
    .addNode("fetch", createFetchNode())
    .addNode("analyze", createAnalyzeNode(model))
    .addEdge(START, "fetch")
    .addEdge("fetch", "analyze")
    .addEdge("analyze", END);

  return graph.compile();
}

export { WebsiteAnalysisState };
