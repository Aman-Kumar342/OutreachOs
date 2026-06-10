import { Inject, Injectable, Logger } from "@nestjs/common";
import { DRIZZLE } from "../../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { ApifyClient, ActorRegistry, CredentialStore } from "@atlas/connectors";
import { RuntimeService } from "../../runtime/runtime.service";
import { AtlasConfigService } from "../../config/config.service";
import { AiKeyService } from "../../ai/ai-key.service";
import type { ContactInput, ContactProvider, ContactSignals } from "../contact-provider";

/**
 * C2 + C3 — FREE (uses Apify web-search credit): the OSINT engine. Searches the wider internet
 * for the company's decision-maker and their public profiles (LinkedIn/Twitter/email/phone),
 * scrapes the SERP, and an NVIDIA synthesis step extracts a structured contact dossier.
 * Gracefully no-ops if Apify isn't connected / out of credit.
 */
@Injectable()
export class OsintProvider implements ContactProvider {
  readonly name = "web_osint";
  readonly cost = 3;
  private readonly logger = new Logger(OsintProvider.name);
  private readonly credStore: CredentialStore;

  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    private readonly runtime: RuntimeService,
    private readonly config: AtlasConfigService,
    private readonly aiKey: AiKeyService,
  ) {
    this.credStore = new CredentialStore({ db: this.db, encKey: this.config.encKey });
  }

  enabled(_orgId: string): boolean {
    return true; // gated at runtime by Apify creds + AI key availability
  }

  async find(input: ContactInput): Promise<Partial<ContactSignals> | null> {
    const creds = await this.credStore.load(input.orgId, "apify");
    if (!creds) return null; // no Apify → skip (site/pattern providers still run)

    const apify = new ApifyClient(input.orgId, creds, this.runtime.getRuntime());
    const actor = await new ActorRegistry(this.db).resolve({ orgId: input.orgId, tier: "A", source: "web_search" });
    if (!actor) return null;

    const queries = this.queries(input);
    const corpus: { title: string; url: string; snippet: string }[] = [];
    for (const q of queries) {
      try {
        const run = await apify.runActor(actor.actorId, { ...actor.defaultInput, queries: q, maxPagesPerQuery: 1, resultsPerPage: 10 });
        const finished = await apify.waitForRun(run.id, 4000, 90_000);
        if (finished.status !== "SUCCEEDED") continue;
        await apify.fetchDataset(finished.defaultDatasetId, async (items) => {
          for (const item of items) {
            for (const r of ((item as any).organicResults ?? []) as any[]) {
              if (r.title && r.url) corpus.push({ title: r.title, url: r.url, snippet: r.description ?? r.snippet ?? "" });
            }
          }
        }, { limit: 20 });
      } catch (e) {
        this.logger.warn(`OSINT query failed ("${q}"): ${e instanceof Error ? e.message : e}`);
        // Likely Apify credit/blocked — stop early.
        break;
      }
    }
    if (corpus.length === 0) return null;
    return this.synthesize(input, corpus);
  }

  private queries(input: ContactInput): string[] {
    const c = input.companyName;
    const qs = [
      `"${c}" CEO OR founder OR owner OR president`,
      `"${c}" leadership OR "our team" OR management`,
      `"${c}" ${input.domain ?? ""} email OR contact`,
      `"${c}" linkedin`,
    ];
    if (input.personName) {
      qs.push(`"${input.personName}" "${c}" linkedin email`, `"${input.personName}" twitter OR contact`);
    }
    return qs.slice(0, 5);
  }

  private async synthesize(input: ContactInput, corpus: { title: string; url: string; snippet: string }[]): Promise<Partial<ContactSignals> | null> {
    const key = await this.aiKey.resolveKey(input.orgId);
    if (!key) return null;
    const url = `${this.aiKey.baseUrl}/chat/completions`;

    const system = `You are an OSINT contact-research analyst. From web search results about a company,
extract the best DECISION-MAKER and any public contact info. Use ONLY what the results support; do not invent.
Output JSON:
{"people":[{"name":"...","title":"...","linkedin":"https://...","twitter":"https://...","email":"..."}],
 "emails":["..."],"phones":["..."],
 "socials":{"linkedin":"company linkedin url","twitter":"...","instagram":"...","facebook":"..."}}
Prefer the most senior person (owner/founder/CEO/CMO). Emails must look real (no placeholders). Omit unknown fields.`;
    const corpusText = corpus.slice(0, 30).map((r, i) => `[${i + 1}] ${r.title} — ${r.snippet} (${r.url})`).join("\n").slice(0, 6000);
    const user = `Company: ${input.companyName}\nDomain: ${input.domain ?? "?"}\n${input.city ? `Location: ${input.city}\n` : ""}\nSEARCH RESULTS:\n${corpusText}\n\nExtract the decision-maker + contact info as JSON.`;

    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        signal: AbortSignal.timeout(70_000),
        body: JSON.stringify({
          model: "deepseek-ai/deepseek-v4-flash",
          messages: [{ role: "system", content: system }, { role: "user", content: user }],
          max_tokens: 900,
          temperature: 0.2,
        }),
      });
      if (!res.ok) return null;
      const data = await res.json();
      const text = data.choices?.[0]?.message?.content ?? "{}";
      const m = text.match(/\{[\s\S]*\}/);
      const parsed = m ? JSON.parse(m[0]) : {};
      const out: Partial<ContactSignals> = { emails: [], phones: [], socials: {}, people: [], source: this.name };
      for (const e of parsed.emails ?? []) if (typeof e === "string" && e.includes("@")) out.emails!.push({ value: e.toLowerCase(), status: "unknown", source: this.name });
      for (const ph of parsed.phones ?? []) if (typeof ph === "string") out.phones!.push(ph);
      for (const [k, v] of Object.entries(parsed.socials ?? {})) if (typeof v === "string" && v) out.socials![k] = v;
      for (const p of parsed.people ?? []) {
        out.people!.push({ name: p.name ?? null, title: p.title ?? null, linkedin: p.linkedin ?? null, twitter: p.twitter ?? null, email: p.email ? String(p.email).toLowerCase() : null, source: this.name });
        if (p.email && typeof p.email === "string" && p.email.includes("@")) out.emails!.push({ value: p.email.toLowerCase(), status: "unknown", source: this.name });
      }
      return out;
    } catch (e) {
      this.logger.warn(`OSINT synthesis failed: ${e instanceof Error ? e.message : e}`);
      return null;
    }
  }
}
