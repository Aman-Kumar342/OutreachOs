/**
 * Contact enrichment is an aggregation: many sources (free site-scrape, AI web OSINT,
 * email-pattern verification, paid providers) each emit ContactSignals, and the
 * EnrichmentService merges them into one best-known contact with provenance + confidence.
 */

export type EmailStatus = "valid" | "risky" | "invalid" | "unknown";

export interface EmailSignal {
  value: string;
  status: EmailStatus;
  /** Provider that produced it. */
  source: string;
}

export interface PersonHit {
  name?: string | null;
  title?: string | null;
  linkedin?: string | null;
  twitter?: string | null;
  email?: string | null;
  source: string;
}

export interface ContactSignals {
  emails: EmailSignal[];
  phones: string[];
  /** linkedin | twitter | instagram | facebook | youtube | github | personal */
  socials: Record<string, string>;
  /** Decision-makers discovered (name + title + their own profiles/email). */
  people: PersonHit[];
  source: string;
}

export interface ContactInput {
  orgId: string;
  companyName: string;
  domain: string | null;
  websiteUrl: string | null;
  industry?: string | null;
  city?: string | null;
  /** Decision-maker name if already known (improves email-pattern guessing). */
  personName?: string | null;
}

export interface ContactProvider {
  readonly name: string;
  /** Usable for this org right now (e.g. has a per-org API key / Apify access). */
  enabled(orgId: string): boolean | Promise<boolean>;
  /** Cheaper providers run first; the waterfall stops once confidence is high. */
  readonly cost: number;
  find(input: ContactInput): Promise<Partial<ContactSignals> | null>;
  /** Optional single-email deliverability check (Hunter, Prospeo). */
  verifyEmail?(orgId: string, email: string): Promise<EmailStatus | null>;
}

export function emptySignals(source = "merged"): ContactSignals {
  return { emails: [], phones: [], socials: {}, people: [], source };
}

/** Rank emails: valid > risky > unknown, then on-domain first. */
function emailRank(e: EmailSignal, domain: string | null): number {
  const statusScore = e.status === "valid" ? 3 : e.status === "risky" ? 2 : e.status === "unknown" ? 1 : 0;
  const onDomain = domain && e.value.toLowerCase().endsWith(`@${domain.toLowerCase()}`) ? 1 : 0;
  return statusScore * 2 + onDomain;
}

/** Merge many partial signals into one ContactSignals (deduped). */
export function aggregateSignals(parts: (Partial<ContactSignals> | null | undefined)[], domain: string | null): ContactSignals {
  const out = emptySignals();
  const seenEmail = new Set<string>();
  const seenPhone = new Set<string>();
  for (const p of parts) {
    if (!p) continue;
    for (const e of p.emails ?? []) {
      const v = e.value.toLowerCase().trim();
      if (!v || seenEmail.has(v)) continue;
      seenEmail.add(v);
      out.emails.push({ ...e, value: v });
    }
    for (const ph of p.phones ?? []) {
      const v = ph.trim();
      if (!v || seenPhone.has(v)) continue;
      seenPhone.add(v);
      out.phones.push(v);
    }
    for (const [k, val] of Object.entries(p.socials ?? {})) {
      if (val && !out.socials[k]) out.socials[k] = val;
    }
    for (const person of p.people ?? []) out.people.push(person);
  }
  out.emails.sort((a, b) => emailRank(b, domain) - emailRank(a, domain));
  return out;
}

/** Pick the single best contact (name/title/email/phone/socials) from merged signals. */
export function bestContact(sig: ContactSignals) {
  // Prefer a named decision-maker; merge their own profiles in.
  const person = sig.people.find((p) => p.name) ?? null;
  const socials = { ...sig.socials };
  if (person?.linkedin && !socials.linkedin) socials.linkedin = person.linkedin;
  if (person?.twitter && !socials.twitter) socials.twitter = person.twitter;

  // Best email: the person's own email if present, else the top-ranked.
  const personEmail = person?.email
    ? sig.emails.find((e) => e.value === person.email!.toLowerCase()) ?? { value: person.email!.toLowerCase(), status: "unknown" as EmailStatus, source: person.source }
    : null;
  const email = personEmail ?? sig.emails[0] ?? null;

  return {
    fullName: person?.name ?? null,
    title: person?.title ?? null,
    email: email?.value ?? null,
    emailStatus: email?.status ?? null,
    phone: sig.phones[0] ?? null,
    socials,
    allEmails: sig.emails,
    allPeople: sig.people,
  };
}
