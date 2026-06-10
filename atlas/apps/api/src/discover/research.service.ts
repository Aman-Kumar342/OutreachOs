import { Injectable, Logger } from "@nestjs/common";
import { AtlasConfigService } from "../config/config.service";
import { AiKeyService } from "../ai/ai-key.service";

export interface ResearchProspect {
  company: string;
  domain: string | null;
  urgency: "hot" | "warm" | "grow";
  painPoint: string;          // where WE assess they're weak / lacking
  buyingSignal: string;       // observable evidence (optional)
  fitScore: number;           // 0-100: OUR judgment of how good a fit they are
  gaps: string[];             // specific weaknesses we'd fix
  howWeHelp: string;          // what our agency would sell/build for them
  sizeBand: "enterprise" | "mid" | "smb"; // OUR estimate of company size → drives tier
  sourceUrl: string | null;
}

interface SerpResult {
  title: string;
  url: string;
  snippet: string;
}

/**
 * Prospect Research Agent (the "search for their pain, not your service" method).
 *
 * Two DeepSeek calls:
 *  1. planQueries — turn a niche + agency context into PAIN/SIGNAL-based web searches
 *     (hiring signals, governance gaps, funding, complaints) — NOT searches for our service.
 *  2. synthesizeProspects — read the combined SERP titles+snippets and extract NAMED
 *     companies with their buying signal + urgency tier, pulling names even out of
 *     "top 10" articles and list posts.
 */
@Injectable()
export class ResearchService {
  private readonly logger = new Logger(ResearchService.name);

  constructor(private readonly config: AtlasConfigService, private readonly aiKey: AiKeyService) {}

  private async deepseek(orgId: string | undefined, system: string, user: string, maxTokens = 1200) {
    // NVIDIA key from the org's connector credential (Settings → Connectors), env fallback.
    const key = await this.aiKey.resolveKey(orgId);
    if (!key) throw new Error("No AI provider configured — add a NVIDIA key in Settings → Connectors.");
    const url = `${this.aiKey.baseUrl}/chat/completions`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: "deepseek-ai/deepseek-v4-flash",
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        response_format: { type: "json_object" },
        max_tokens: maxTokens,
        temperature: 0.3,
      }),
    });
    if (!res.ok) {
      const t = await res.text().catch(() => "");
      throw new Error(`DeepSeek ${res.status}: ${t.slice(0, 150)}`);
    }
    const body = await res.json();
    const content = body.choices?.[0]?.message?.content ?? "{}";
    const finish = body.choices?.[0]?.finish_reason;
    if (finish === "length") {
      this.logger.warn("DeepSeek response truncated (hit max_tokens) — parsing best-effort");
    }
    const tryParse = (s: string) => { try { return JSON.parse(s); } catch { return null; } };
    let r = tryParse(content);
    if (r) return r;
    // Best-effort: cut to the last complete array element + close the JSON.
    let cleaned = content.replace(/```json|```/gi, "").trim();
    r = tryParse(cleaned);
    if (r) return r;
    // Repair a truncated prospects array: keep up to the last "}," then close.
    const lastObj = cleaned.lastIndexOf("},");
    if (lastObj > 0) {
      const repaired = cleaned.slice(0, lastObj + 1) + "]}";
      r = tryParse(repaired);
      if (r) return r;
    }
    this.logger.error("DeepSeek JSON unparseable");
    return {};
  }

  /** Generate 4-6 pain/signal-based web search queries for a niche. */
  async planQueries(orgId: string | undefined, niche: string, businessContext?: string | null, year = 2026): Promise<string[]> {
    const system = `You are a B2B prospecting strategist for an AI automation agency.
GOAL: surface a broad set of REAL COMPANIES in the target segment that we can then
analyze and qualify ourselves — NOT only companies that already say they need AI.

Produce GOOGLE WEB SEARCH queries that return LISTS of named companies in the segment:
- "top/best/largest/fastest-growing [segment] companies ${year}" (these list many names)
- "[segment] companies in [region]" / industry directories / "[segment] brands list"
- a FEW behavioral-signal queries (recent funding, hiring, expansion) as a bonus
Avoid searching for our own service. Favor queries that yield MANY company names to qualify.
Cast a WIDE net — vary by sub-segment, geography, size band, and adjacent categories so the
queries together surface as many DISTINCT companies as possible (aim for breadth, not overlap).
Return JSON: {"queries": ["...", "..."]}  — 10 to 14 real, DISTINCT Google search strings.`;
    const user = `${businessContext ? `Agency context: ${businessContext}\n` : ""}Niche/ICP: "${niche}"\nGenerate a wide, non-overlapping set of company-list search queries.`;
    const r = await this.deepseek(orgId, system, user, 900);
    const queries: string[] = Array.isArray(r.queries) ? r.queries.slice(0, 14) : [];
    return queries.length ? queries : [`top ${niche} companies ${year}`, `largest ${niche} brands list`, `fastest growing ${niche} companies ${year}`, `${niche} companies directory`];
  }

  /**
   * Synthesize prospects across a LARGE corpus by chunking it and running synthesis on
   * each chunk in parallel, then merging + deduping. A single LLM call caps at ~20-30
   * prospects (token limit); chunking lifts the ceiling to dozens-hundreds per run.
   */
  async synthesizeAllProspects(
    orgId: string | undefined,
    results: SerpResult[],
    niche: string,
    businessContext?: string | null,
    chunkSize = 25,
  ): Promise<ResearchProspect[]> {
    if (results.length === 0) return [];
    const chunks: SerpResult[][] = [];
    for (let i = 0; i < results.length; i += chunkSize) {
      chunks.push(results.slice(i, i + chunkSize));
    }
    this.logger.log(`Synthesizing ${results.length} SERP results in ${chunks.length} chunk(s)…`);

    const settled = await Promise.allSettled(
      chunks.map((c) => this.synthesizeProspects(orgId, c, niche, businessContext)),
    );

    // Merge + dedup by domain (fallback to normalized name).
    const byKey = new Map<string, ResearchProspect>();
    for (const s of settled) {
      if (s.status !== "fulfilled") continue;
      for (const p of s.value) {
        const key = p.domain
          ? `d:${p.domain.toLowerCase()}`
          : `n:${p.company.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()}`;
        const existing = byKey.get(key);
        // Keep the higher-fit instance if the same company appears in two chunks.
        if (!existing || p.fitScore > existing.fitScore) byKey.set(key, p);
      }
    }
    return [...byKey.values()].sort((a, b) => b.fitScore - a.fitScore);
  }

  /** Extract named prospects (company + signal + urgency) from combined SERP results. */
  async synthesizeProspects(orgId: string | undefined, results: SerpResult[], niche: string, businessContext?: string | null): Promise<ResearchProspect[]> {
    if (results.length === 0) return [];
    const system = `You are a prospect QUALIFICATION analyst for an AI automation agency.
From web search results, EXTRACT named COMPANIES in the target segment (including every
company named inside "top 10 / best X" list articles — extract them all, skip only the
publisher). Then, crucially, JUDGE each company's fit FOR US using your knowledge of what
that company does — do NOT rely on them saying they need AI. WE decide where they likely
lack and how we'd help.

For each company output:
- domain: best-guess website domain, else null.
- gaps: 1-3 specific weaknesses they LIKELY have that AI/automation fixes (e.g. "no AI support
  on a high-traffic D2C store", "manual lead handling", "no booking automation", "slow content ops").
- howWeHelp: one sentence — the concrete service/build we'd sell them.
- fitScore: 0-100, YOUR judgment of how strong a prospect they are for our agency (size, likely
  budget, clarity of the gap, how well our services map).
- sizeBand: "enterprise" (large corp / Fortune / Global 2000 / $1B+ revenue / 1000+ staff / well-known
  global brand), "mid" (mid-market, regional leader, scale-up, ~100-1000 staff), or "smb" (small business).
  Use your knowledge of the company; when unsure for a recognizable national/global brand, prefer "enterprise".
- urgency: "hot" (clear acute trigger), "warm" (strong fit, no trigger), "grow" (fits, nurture).
- painPoint: one sentence describing their core gap (your assessment).
- buyingSignal: any observable evidence if present, else "" (it's fine to be empty — fit matters more than stated intent).
Return JSON: {"prospects":[{"company":"...","domain":"...","gaps":["..."],"howWeHelp":"...","fitScore":0,"sizeBand":"enterprise|mid|smb","urgency":"hot|warm|grow","painPoint":"...","buyingSignal":"...","sourceUrl":"..."}]}  (max 20).`;
    const corpus = results
      .slice(0, 35)
      .map((r, i) => `[${i + 1}] ${r.title} — ${r.snippet}`.slice(0, 300))
      .join("\n");
    const user = `${businessContext ? `Agency context (judge fit FOR US): ${businessContext}\n` : ""}Niche/ICP: "${niche}"\n\nSEARCH RESULTS:\n${corpus}\n\nExtract up to 20 companies, and for each JUDGE their fit, gaps, and how we'd help. Keep each field to one short sentence.`;
    const r = await this.deepseek(orgId, system, user, 4096);
    const prospects: any[] = Array.isArray(r.prospects) ? r.prospects : [];
    return prospects
      .filter((p) => p.company && p.company.length >= 2)
      .map((p) => ({
        company: p.company,
        domain: p.domain ?? null,
        urgency: ["hot", "warm", "grow"].includes(p.urgency) ? p.urgency : "grow",
        painPoint: p.painPoint ?? "",
        buyingSignal: p.buyingSignal ?? "",
        fitScore: typeof p.fitScore === "number" ? Math.max(0, Math.min(100, p.fitScore)) : 50,
        gaps: Array.isArray(p.gaps) ? p.gaps.slice(0, 3) : [],
        howWeHelp: p.howWeHelp ?? "",
        sizeBand: ["enterprise", "mid", "smb"].includes(p.sizeBand) ? p.sizeBand : "mid",
        sourceUrl: p.sourceUrl ?? null,
      }))
      .sort((a, b) => b.fitScore - a.fitScore)
      .slice(0, 30);
  }
}
