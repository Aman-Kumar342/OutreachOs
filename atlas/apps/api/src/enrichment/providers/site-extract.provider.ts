import { Injectable, Logger } from "@nestjs/common";
import type { ContactInput, ContactProvider, ContactSignals } from "../contact-provider";

const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const JUNK_EMAIL = /(example|sentry|wixpress|\.png|\.jpe?g|\.gif|\.svg|\.webp|godaddy|yourdomain|email@|name@|domain\.com|@sentry|core-js|\.js$)/i;
const SOCIAL_RES: Record<string, RegExp> = {
  linkedin: /https?:\/\/(?:[a-z]{2,3}\.)?linkedin\.com\/(?:company|in)\/[A-Za-z0-9._-]+/i,
  twitter: /https?:\/\/(?:www\.)?(?:twitter|x)\.com\/[A-Za-z0-9_]{2,}/i,
  instagram: /https?:\/\/(?:www\.)?instagram\.com\/[A-Za-z0-9_.]+/i,
  facebook: /https?:\/\/(?:www\.)?facebook\.com\/[A-Za-z0-9_.-]+/i,
  youtube: /https?:\/\/(?:www\.)?youtube\.com\/(?:@|channel\/|c\/)[A-Za-z0-9_-]+/i,
  github: /https?:\/\/(?:www\.)?github\.com\/[A-Za-z0-9_-]+/i,
};
// Pages most likely to expose real contact info / people.
const PATHS = ["", "/contact", "/contact-us", "/about", "/about-us", "/team", "/our-team", "/leadership", "/staff", "/people"];

/** C1 — FREE: crawl several of the company's own pages for emails/phones/socials. */
@Injectable()
export class SiteExtractProvider implements ContactProvider {
  readonly name = "site_extract";
  readonly cost = 0;
  private readonly logger = new Logger(SiteExtractProvider.name);

  enabled(_orgId: string): boolean {
    return true;
  }

  async find(input: ContactInput): Promise<Partial<ContactSignals> | null> {
    const base = input.websiteUrl ?? (input.domain ? `https://${input.domain}` : null);
    const origin = base ? this.origin(base) : null;
    if (!origin) return null;

    const out: Partial<ContactSignals> = { emails: [], phones: [], socials: {}, source: this.name };
    let pagesFetched = 0;
    for (const path of PATHS) {
      if (pagesFetched >= 6) break; // cap fetches
      const html = await this.fetchHtml(`${origin}${path}`);
      if (!html) continue;
      pagesFetched++;
      this.absorb(html, input.domain, out);
    }
    const has = (out.emails?.length ?? 0) || (out.phones?.length ?? 0) || Object.keys(out.socials ?? {}).length;
    return has ? out : null;
  }

  private absorb(html: string, domain: string | null, out: Partial<ContactSignals>) {
    for (const raw of html.match(EMAIL_RE) ?? []) {
      const e = raw.toLowerCase();
      if (JUNK_EMAIL.test(e)) continue;
      if (!out.emails!.some((x) => x.value === e)) {
        const onDomain = domain && e.endsWith(`@${domain.toLowerCase()}`);
        out.emails!.push({ value: e, status: "valid", source: this.name }); // listed on their own site
      }
    }
    for (const m of html.matchAll(/tel:([+0-9()\-.\s]{7,20})/gi)) {
      const ph = m[1].trim();
      if (ph && !out.phones!.includes(ph)) out.phones!.push(ph);
    }
    for (const [k, re] of Object.entries(SOCIAL_RES)) {
      if (!out.socials![k]) {
        const m = html.match(re);
        if (m) out.socials![k] = m[0];
      }
    }
  }

  private origin(url: string): string | null {
    try {
      return new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).origin;
    } catch {
      return null;
    }
  }

  private async fetchHtml(url: string): Promise<string | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        redirect: "follow",
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
          Accept: "text/html",
        },
      });
      if (!res.ok) return null;
      return (await res.text()).slice(0, 300_000);
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }
}
