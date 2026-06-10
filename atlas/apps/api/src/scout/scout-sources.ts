import type { ScoutCandidate, ScoutSignal } from "./scout.types";

// ---- helpers ----------------------------------------------------------------

const UA = "OutreachOS-Scout/1.0 (+https://outreachos.local)";

const MAX_BODY_CHARS = 20_000_000; // bound memory, but the yc-oss all.json dump is ~10MB — don't truncate it

async function fetchText(url: string, init: RequestInit = {}, timeoutMs = 15_000): Promise<string> {
  const res = await fetch(url, {
    ...init,
    headers: { "User-Agent": UA, ...(init.headers ?? {}) },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  const text = await res.text();
  return text.length > MAX_BODY_CHARS ? text.slice(0, MAX_BODY_CHARS) : text;
}

async function fetchJson<T = any>(url: string, init: RequestInit = {}, timeoutMs = 15_000): Promise<T> {
  return JSON.parse(await fetchText(url, init, timeoutMs)) as T;
}

// ONLY true grammatical stopwords. NOT "ai"/"saas"/"startup"/"founder" — those are the
// DISCRIMINATING ICP terms; dropping them collapsed "AI SaaS" to zero terms (and zero candidates).
const STOP = new Set(["the", "and", "for", "with", "that", "this", "a", "an", "of", "to", "in", "on", "company", "companies"]);

/** Significant lowercased terms from the niche query. Never collapses a non-empty niche to []. */
export function nicheTerms(niche: string): string[] {
  const tokens = niche.toLowerCase().replace(/[^a-z0-9\s+#.-]/g, " ").split(/\s+/).filter(Boolean);
  const significant = Array.from(new Set(tokens.filter((t) => t.length >= 2 && !STOP.has(t))));
  if (significant.length > 0) return significant;
  // Fallback: a niche like "AI SaaS" must still produce terms, not silently match nothing.
  return Array.from(new Set(tokens.filter((t) => t.length >= 2)));
}

function matchesNiche(text: string | null | undefined, terms: string[]): boolean {
  if (!text || terms.length === 0) return false;
  const t = text.toLowerCase();
  return terms.some((term) => t.includes(term));
}

// Multi-tenant hosts that are NOT a company's identity — a github.com/owner or a
// medium.com/@x URL must not merge distinct companies under one domain.
const GENERIC_HOSTS = new Set([
  "github.com", "gitlab.com", "gist.github.com", "bitbucket.org", "sourceforge.net",
  "twitter.com", "x.com", "youtube.com", "youtu.be", "medium.com", "substack.com",
  "reddit.com", "linkedin.com", "facebook.com", "instagram.com", "news.ycombinator.com",
  "notion.site", "notion.so", "vercel.app", "herokuapp.com", "netlify.app", "github.io",
  "producthunt.com", "apps.apple.com", "play.google.com", "discord.gg", "discord.com",
  "t.co", "bit.ly", "loom.com", "figma.com", "google.com", "docs.google.com",
  "pages.dev", "web.app", "firebaseapp.com", "repl.co", "glitch.me", "gitbook.io",
  "wordpress.com", "wixsite.com", "weebly.com", "blogspot.com", "tumblr.com",
  // News / publisher / aggregator domains — the article isn't the company (funding posts and
  // HN stories link to these). Dedup by name instead; real domain comes from enrichment.
  "techcrunch.com", "news.crunchbase.com", "crunchbase.com", "inc.com", "forbes.com",
  "businessinsider.com", "venturebeat.com", "theverge.com", "decrypt.co", "axios.com",
  "reuters.com", "bloomberg.com", "cnbc.com", "eu-startups.com", "sifted.eu", "finsmes.com",
  "prnewswire.com", "businesswire.com", "globenewswire.com", "wikipedia.org", "ycombinator.com",
]);

// Public multi-part suffixes — registrable domain is the last 3 labels for these.
const MULTI_SUFFIX = new Set([
  "co.uk", "org.uk", "ac.uk", "gov.uk", "me.uk", "com.au", "net.au", "org.au",
  "co.nz", "co.in", "co.jp", "com.br", "com.mx", "co.za", "com.sg",
]);

/** The registrable domain (eTLD+1): api.acme.com → acme.com, foo.acme.co.uk → acme.co.uk. */
function registrableDomain(host: string): string {
  const labels = host.split(".").filter(Boolean);
  if (labels.length <= 2) return labels.join(".");
  const last2 = labels.slice(-2).join(".");
  if (MULTI_SUFFIX.has(last2)) return labels.slice(-3).join(".");
  return last2;
}

/**
 * Reduce a URL/host to a company's REGISTRABLE domain (eTLD+1, so subdomains of one
 * company don't split into separate leads). Returns null for multi-tenant hosts so
 * the candidate falls back to name-based dedup instead of merging unrelated companies.
 */
export function normDomain(input: string | null | undefined): string | null {
  if (!input) return null;
  let host = input.trim().toLowerCase();
  host = host.replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0]!.split("?")[0]!.split("#")[0]!;
  if (!host || !host.includes(".")) return null;
  if (GENERIC_HOSTS.has(host)) return null;
  const reg = registrableDomain(host);
  if (GENERIC_HOSTS.has(reg)) return null;
  return reg;
}

function normName(name: string): string {
  return name.toLowerCase().replace(/\b(inc|llc|ltd|co|corp|gmbh|labs|technologies|software)\b/g, "").replace(/[^a-z0-9]/g, "").trim();
}

function mk(sourceType: string, name: string, domain: string | null, signal: ScoutSignal): ScoutCandidate {
  const dedupKey = domain ?? normName(name);
  return {
    // Stable across runs AND sources (so the same company merges regardless of which scout found it first).
    candidateId: `c:${dedupKey}`,
    name: name.trim().slice(0, 200),
    domain,
    sourceType,
    rawSignals: [signal],
    newestSignalAt: signal.matchedAt,
    dedupKey,
  };
}

// ---- sources ----------------------------------------------------------------

/** Hacker News (Algolia) — Show HN launches + stories matching the niche. Keyless. */
export async function scoutHackerNews(niche: string, terms: string[], max = 60): Promise<ScoutCandidate[]> {
  const q = encodeURIComponent(niche.slice(0, 80));
  const data = await fetchJson<{ hits: any[] }>(
    `https://hn.algolia.com/api/v1/search_by_date?query=${q}&tags=story&numericFilters=points>1&hitsPerPage=${max}`,
  );
  const out: ScoutCandidate[] = [];
  for (const h of data.hits ?? []) {
    const url: string | null = h.url ?? null;
    const domain = normDomain(url);
    const title: string = h.title ?? "";
    if (!domain && !title) continue;
    if (!matchesNiche(title, terms) && !matchesNiche(h.story_text, terms)) continue;
    const at = h.created_at ?? new Date().toISOString();
    const isShow = /^show hn/i.test(title);
    out.push(mk("hackernews", domain ?? (title.replace(/^show hn:?/i, "").trim() || "HN post"), domain, {
      class: isShow ? "stage_timing" : "build_pain",
      signalText: title.slice(0, 240),
      source: "hackernews",
      matchedAt: at,
    }));
  }
  return out;
}

/** Y Combinator companies (yc-oss open dump) — recent, technical, often funded. Keyless. */
export async function scoutYC(niche: string, terms: string[], max = 80): Promise<ScoutCandidate[]> {
  const all = await fetchJson<any[]>("https://yc-oss.github.io/api/companies/all.json", {}, 25_000);
  const out: ScoutCandidate[] = [];
  for (const c of all ?? []) {
    const blob = `${c.name ?? ""} ${c.one_liner ?? ""} ${c.long_description ?? ""} ${(c.tags ?? []).join(" ")}`;
    if (!matchesNiche(blob, terms)) continue;
    const domain = normDomain(c.website);
    // batch like "W23"/"S24" → approximate recency for newestSignalAt
    const at = batchToDate(c.batch) ?? new Date().toISOString();
    out.push(mk("yc", c.name ?? "YC company", domain, {
      class: "stage_timing",
      signalText: `YC ${c.batch ?? "?"}: ${(c.one_liner ?? "").slice(0, 200)}`,
      source: "yc",
      matchedAt: at,
    }));
    if (out.length >= max) break;
  }
  return out;
}

const SEASON_MONTH: Record<string, string> = { winter: "01", spring: "04", summer: "06", fall: "09" };

/** YC batch → approx date. The live yc-oss feed spells batches out ("Winter 2012"); the
 * abbreviated "W12" form is kept as a fallback. Non-seasonal values (e.g. "IK12") → null. */
function batchToDate(batch: string | null | undefined): string | null {
  if (!batch) return null;
  const b = batch.trim();
  const seasonal = /^(Winter|Spring|Summer|Fall)\s+(\d{4})$/i.exec(b);
  if (seasonal) return `${seasonal[2]}-${SEASON_MONTH[seasonal[1]!.toLowerCase()]}-01T00:00:00.000Z`;
  const abbr = /^([WSF])(\d{2})$/.exec(b);
  if (abbr) {
    const year = 2000 + Number(abbr[2]);
    const month = abbr[1] === "W" ? "01" : abbr[1] === "S" ? "06" : "09";
    return `${year}-${month}-01T00:00:00.000Z`;
  }
  return null;
}

/** GitHub repositories matching the niche (recent activity). GITHUB_TOKEN lifts the rate limit. */
export async function scoutGitHub(niche: string, terms: string[], token?: string, max = 50): Promise<ScoutCandidate[]> {
  const q = encodeURIComponent(`${niche.slice(0, 80)} in:name,description,readme pushed:>2025-09-01`);
  const headers: Record<string, string> = { Accept: "application/vnd.github+json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  const data = await fetchJson<{ items: any[] }>(
    `https://api.github.com/search/repositories?q=${q}&sort=updated&order=desc&per_page=${max}`,
    { headers },
  );
  const out: ScoutCandidate[] = [];
  for (const r of data.items ?? []) {
    const blob = `${r.name ?? ""} ${r.description ?? ""}`;
    if (!matchesNiche(blob, terms)) continue;
    const domain = normDomain(r.homepage) ?? normDomain(r.owner?.blog);
    const name = r.owner?.type === "Organization" ? (r.owner?.login ?? r.name) : r.full_name ?? r.name;
    if (!name) continue;
    out.push(mk("github", name, domain, {
      class: "technographic",
      signalText: `repo ${r.full_name}: ${(r.description ?? "").slice(0, 180)}`,
      source: "github",
      matchedAt: r.pushed_at ?? new Date().toISOString(),
    }));
  }
  return out;
}

/** Product Hunt recent launches matching the niche. Requires PRODUCTHUNT_TOKEN (else skipped). */
export async function scoutProductHunt(niche: string, terms: string[], token?: string, max = 40): Promise<ScoutCandidate[]> {
  if (!token) throw new Error("unconfigured: PRODUCTHUNT_TOKEN");
  const query = `query { posts(order: NEWEST, first: ${max}) { edges { node { name tagline website createdAt } } } }`;
  const data = await fetchJson<any>("https://api.producthunt.com/v2/api/graphql", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ query }),
  });
  const edges = data?.data?.posts?.edges ?? [];
  const out: ScoutCandidate[] = [];
  for (const e of edges) {
    const n = e.node;
    if (!matchesNiche(`${n.name} ${n.tagline}`, terms)) continue;
    out.push(mk("product_hunt", n.name, normDomain(n.website), {
      class: "stage_timing",
      signalText: `PH launch: ${n.tagline ?? ""}`.slice(0, 220),
      source: "product_hunt",
      matchedAt: n.createdAt ?? new Date().toISOString(),
    }));
  }
  return out;
}

/** Funding announcements via RSS (keyless). Loose niche match on title/description. */
export async function scoutFundingRss(niche: string, terms: string[], max = 40): Promise<ScoutCandidate[]> {
  const feeds = [
    "https://techcrunch.com/category/venture/feed/",
    "https://news.crunchbase.com/feed/",
  ];
  const out: ScoutCandidate[] = [];
  for (const feed of feeds) {
    let xml: string;
    try {
      xml = await fetchText(feed, {}, 15_000);
    } catch {
      continue; // one feed down shouldn't sink the source
    }
    const items = xml.split(/<item[>\s]/i).slice(1);
    for (const item of items) {
      const title = decodeXml(extractTag(item, "title"));
      const desc = decodeXml(extractTag(item, "description"));
      const pub = extractTag(item, "pubDate");
      if (!matchesNiche(`${title} ${desc}`, terms)) continue;
      // Company name heuristic: leading proper-noun phrase before a funding verb.
      const name = guessCompany(title) ?? title.slice(0, 80);
      // The <link> is the ARTICLE url (techcrunch.com/inc.com) — the publisher, NOT the funded
      // company. Use null domain (dedup by name); the real domain comes from later enrichment.
      out.push(mk("funding", name, null, {
        class: "funding",
        signalText: title.slice(0, 240),
        source: "funding",
        matchedAt: safeDate(pub),
      }));
      if (out.length >= max) break;
    }
    if (out.length >= max) break;
  }
  return out;
}

function extractTag(block: string, tag: string): string {
  const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, "i");
  const m = re.exec(block);
  if (!m) return "";
  return m[1]!.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").trim();
}

/** Parse a date string defensively — never throws (a bad pubDate must not sink the whole source). */
function safeDate(s: string | null | undefined): string {
  if (s) {
    const d = new Date(s);
    if (!isNaN(d.getTime())) return d.toISOString();
  }
  return new Date().toISOString();
}

function decodeXml(s: string): string {
  return s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/<[^>]+>/g, "").trim();
}

function guessCompany(title: string): string | null {
  // "Acme raises $5M ..." / "Acme lands ..." / "Acme closes ..."
  const m = /^(.+?)\s+(raises|lands|closes|secures|nabs|bags|scores|gets)\s+/i.exec(title);
  return m ? m[1]!.trim() : null;
}
