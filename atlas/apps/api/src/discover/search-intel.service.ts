import { Injectable, Logger } from "@nestjs/common";
import { AtlasConfigService } from "../config/config.service";
import { AiKeyService } from "../ai/ai-key.service";

export interface SearchIntel {
  intent: string;
  industry: string | null;
  enhancedQueries: string[];
  suggestedTiers: string[];
  suggestedCountry: string | null;
  targetingNotes: string;
  aiOpportunities: string[];
}

const SYSTEM_PROMPT = `You are a B2B lead-generation search strategist for an AI automation agency.
The agency finds local/SMB businesses via Google Maps and sells them AI automation
(chatbots, online booking, CRM, lead capture, follow-up automation).

Given a user's raw search input, analyze their INTENT and produce OPTIMIZED Google Maps
search queries that will return the most relevant prospects.

Tier guide:
- A: Established businesses (5-200 employees, $1k-$10k/mo budget) — dental, law, HVAC, roofing, medical, real estate, marketing agencies
- B: Small businesses (1-20 employees, $500-$3k/mo) — consultants, coaches, accountants, recruiters
- C: Solopreneurs (1 person, $200-$1k/mo) — creators, YouTubers, course creators
- D: Businesses without websites ($500-$3k/mo for website + AI bundle) — restaurants, trades, local services

Rules:
- enhancedQueries: 3 concrete "[business type] in [city/region]" strings optimized for Google Maps. If no location given, suggest adding one and use a major relevant city.
- suggestedTiers: which tier(s) best fit this search (array of "A"/"B"/"C"/"D").
- suggestedCountry: ISO-2 (US/CA/AU/GB) inferred from the query, or the most likely market.
- aiOpportunities: 2-4 specific AI/automation services the agency could sell this segment.

Respond ONLY with valid JSON:
{
  "intent": "one-sentence description of what they're looking for",
  "industry": "detected industry or null",
  "enhancedQueries": ["...", "...", "..."],
  "suggestedTiers": ["A"],
  "suggestedCountry": "US",
  "targetingNotes": "why this segment is a good fit and what to emphasize",
  "aiOpportunities": ["...", "..."]
}`;

@Injectable()
export class SearchIntelService {
  private readonly logger = new Logger(SearchIntelService.name);

  constructor(private readonly config: AtlasConfigService, private readonly aiKey: AiKeyService) {}

  async analyze(
    rawQuery: string,
    context?: { tiers?: string[]; countries?: string[]; businessContext?: string | null; orgId?: string },
  ): Promise<SearchIntel> {
    const key = await this.aiKey.resolveKey(context?.orgId);
    if (!key) {
      throw new Error("No AI provider configured — add a NVIDIA key in Settings → Connectors.");
    }

    const userContent = `${context?.businessContext ? `OUR AGENCY CONTEXT (target leads that fit US):\n${context.businessContext}\n\n` : ""}Raw search input: "${rawQuery}"
${context?.tiers?.length ? `Currently selected tiers: ${context.tiers.join(", ")}` : ""}
${context?.countries?.length ? `Currently selected countries: ${context.countries.join(", ")}` : ""}

Analyze the intent and produce optimized search queries that find prospects who best fit OUR agency. If we target large/enterprise/D2C companies, recommend the appropriate data approach (these are NOT found on Google Maps — they need company databases like Apollo with revenue/headcount filters).`;

    const res = await fetch(`${this.aiKey.baseUrl}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: "deepseek-ai/deepseek-v4-flash",
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: userContent },
        ],
        response_format: { type: "json_object" },
        max_tokens: 800,
        temperature: 0.4,
      }),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => "");
      this.logger.error(`DeepSeek analyze failed ${res.status}: ${text.slice(0, 200)}`);
      throw new Error(`Search analysis failed (${res.status})`);
    }

    const body = await res.json();
    const content = body.choices?.[0]?.message?.content ?? "{}";
    let parsed: any;
    try {
      parsed = JSON.parse(content);
    } catch {
      const m = content.match(/\{[\s\S]*\}/);
      parsed = m ? JSON.parse(m[0]) : {};
    }

    return {
      intent: parsed.intent ?? "General prospect search",
      industry: parsed.industry ?? null,
      enhancedQueries: Array.isArray(parsed.enhancedQueries) ? parsed.enhancedQueries.slice(0, 3) : [],
      suggestedTiers: Array.isArray(parsed.suggestedTiers) ? parsed.suggestedTiers : [],
      suggestedCountry: parsed.suggestedCountry ?? null,
      targetingNotes: parsed.targetingNotes ?? "",
      aiOpportunities: Array.isArray(parsed.aiOpportunities) ? parsed.aiOpportunities.slice(0, 4) : [],
    };
  }
}
