---
name: lead-intake
description: Normalize a raw lead (form, DM, CSV row, or scraped record) into the v5 Lead shape, dedupe it, enrich it, stamp compliance, write it to state/leads.json, and hand off to tier-classifier. Use when a raw lead arrives from any source and needs to become a clean, tiered-ready, compliance-tagged record.
---

# Lead Intake

This skill is the front door. A raw lead lands as a name, a domain, a Reddit handle, a form submission, a DM, a CSV row, or a scraped row. The job is to turn that mess into one clean record in the v5 Lead shape, with the triggering signal preserved, enrichment attached, and compliance stamped, then route it to `tier-classifier` for the tier call. This skill does not send anything and does not decide the tier. It assembles facts honestly so the classifier can judge.

## When to run

- A form, DM, or inbound reply arrives.
- A CSV or scraped batch needs normalizing into the lead store.
- An offer-first segment pull (Apollo, Sales Navigator) needs each row turned into a record.

## Inputs

- The raw lead payload (whatever fields the source gave, often partial).
- `state/leads.json`: existing records, for dedupe.
- `state/source-platforms.json`: the platform stack, to tag where the lead came from and which provider owns each signal.
- `docs/outreach/research-enrichment-stack.md`: the enrichment pipeline this skill calls.

## The v5 Lead shape (the output contract)

Every record written must fit this shape. Fields you cannot yet fill stay null or default safe, never guessed.

- `id`: stable slug, e.g. `ld-<company-slug>`.
- `company`, `contact`, `title`, `industry`: the identity block.
- `buyerTier`: `T1` to `T4` (or anchor). Leave this for `tier-classifier`. Do not set it here.
- `readiness`: `Hot` / `Warm` / `Cold`. Also the classifier's call, not intake's.
- `budgetBand`: a human band, e.g. `"$4-8k/mo"`. Classifier sets the final value.
- `budgetTier`: numeric monthly for economics math (2000 / 5000 / 10000). Classifier sets it.
- `matchedOffer`: the offer hypothesis from the diagnosis. Intake may propose; classifier confirms.
- `expectedValue`: numeric. Filled after tier and offer settle.
- `stage`: lifecycle stage. Intake writes `"New"`.
- `signals[]`: the triggering signal plus the firmographic and technographic facts that support it. Keep the source URL with each.
- `firmographics`: size, funding, headcount, geo, industry, in one line.
- `technographics`: the live stack from BuiltWith.
- `productizable`: boolean, optional. Leave null at intake.
- `compliance { region, canEmail, requiresOptOut }`: the envelope. Intake stamps this. See Compliance below.
- `lastTouched`: human-readable freshness.
- Envelope fields: `sourceAgent: "lead-intake"`, `confidence` (the classifier overwrites with its tier confidence), `needsHumanApproval`, `createdAt`, `updatedAt` (ISO 8601).

## Steps

### 1. Parse

Read the raw payload and map whatever it contains onto the identity block: company, contact, title, industry, domain. Sources differ:

- **Form / DM:** a person and a stated need. Capture the verbatim ask as the first entry in `signals[]`. That sentence is the strongest input the classifier gets.
- **CSV / scraped row:** column-mapped firmographic fields. Map known columns, drop noise.
- **Scraped pain (Reddit, HN, Twitter):** a handle and a quote. The quote is the triggering signal. Resolve the handle to a company in step 3.

Normalize as you go: trim, lowercase domains, strip tracking params from URLs, collapse duplicate whitespace. Do not invent a contact name, a title, or a fact the source did not give. A missing field stays missing.

### 2. Dedupe

Before writing anything, check `state/leads.json` for an existing record:

- Match on domain first, then on company name, then on contact email.
- If a match exists, merge into it: add the new signal to `signals[]`, refresh `lastTouched`, and update `updatedAt`. Do not create a second record and do not overwrite an existing tier the classifier already set.
- If no match, create a new record with a fresh stable `id`.

Duplicate records corrupt the pipeline: they double-count, split signal history, and can burn two outreach slots on one buyer. Dedupe is not optional.

### 3. Enrich

Call the enrichment pipeline described in `docs/outreach/research-enrichment-stack.md`. Run it top to bottom and attach facts, not guesses:

1. **Identity resolve:** person to company to domain (Apollo, Sales Navigator).
2. **Firmographics:** size, funding stage and amount, headcount, geo, industry. Write to `firmographics`.
3. **Technographics:** the live stack (BuiltWith). Write to `technographics`. This is the cleanest tier separator, so capture it fully.
4. **Demand / traffic:** SimilarWeb, Meta Ad Library, Bombora or 6sense for the enterprise edge.
5. **Waterfall fill:** Clay raises coverage across the fields above. Fewer nulls in means a more confident classifier call out.

Append every supporting fact to `signals[]` with its source, so the classifier and a human reviewer can see what backed the record. The platform that owns each signal is listed in `state/source-platforms.json`: BuiltWith and Sales Navigator filters carry the most weight, Apollo is the volume spine, Clay is the coverage-raiser, SimilarWeb and Meta Ad Library own the D2C signal, Bombora and 6sense stay light. Do not fabricate a fact a provider did not return. A null field is honest. A guessed field poisons the tier call.

### 4. Stamp compliance

Set `compliance { region, canEmail, requiresOptOut }` before the record is written. This is a hard gate, not an afterthought.

- `region`: drives the regime. EU or UK means GDPR (legitimate-interest basis documented, opt-out honored). US means CAN-SPAM (valid physical address, working opt-out). Canada means CASL (stricter consent posture).
- `canEmail`: starts `false`. It only flips `true` after a real email verification at send time. A provider's "verified" label is a deliverability guess, not a fact, and never sets `canEmail: true` on its own. Catch-all or unverifiable addresses stay `false`.
- `requiresOptOut`: set `true` for any region whose cold-email rules require an opt-out line.

Compliance must be set before any send. Intake hands a draft-ready record to outreach, but a human still approves the actual send and the system never auto-sends off an intake or enrichment result. Sourcing and sending follow different rules: sourcing respects each provider's terms (no LinkedIn scraping, Meta Ad Library is public, licensed data within plan limits); sending follows GDPR, CAN-SPAM, and CASL plus each channel's DM rules.

### 5. Write to state

Write the normalized record into the `state/leads.json` wrapper. The file is an object with a `leads` array. Preserve every existing record in that array, append or merge the one you built, and keep the wrapper shape intact. Set `sourceAgent: "lead-intake"`, write `createdAt` and `updatedAt` as ISO 8601, and write `stage: "New"`. Leave `buyerTier`, `readiness`, `budgetBand`, and `budgetTier` for the classifier rather than guessing them.

### 6. Hand off to tier-classifier

The record is now a filled signal bundle, not a judgement. Hand it to `tier-classifier`, which reasons over the assembled signals and sets `buyerTier`, `readiness`, `budgetBand`, `budgetTier`, `confidence`, and a one-line rationale. When the classifier's confidence is low it sets `needsHumanApproval: true` and routes the lead to manual review rather than auto-tiering. Mis-tiering is worse than no-tiering: it wastes an outreach slot, sends the wrong message, and corrupts the learning loop. Intake's contribution to that honesty is clean facts and no invented fields.

## Output example

```json
{
  "id": "ld-acme-labs",
  "company": "Acme Labs",
  "contact": "Jordan Pike",
  "title": "Co-Founder",
  "industry": "B2B SaaS",
  "buyerTier": null,
  "readiness": null,
  "budgetBand": null,
  "budgetTier": null,
  "matchedOffer": "Production Rebuild",
  "expectedValue": null,
  "stage": "New",
  "signals": [
    { "summary": "Reddit: outgrew Bubble, need to move off no-code", "source": "https://reddit.com/r/startups/...", "type": "complaint" },
    { "summary": "Seed round 5 weeks ago", "source": "apollo", "type": "funding" },
    { "summary": "Bubble + Zapier stack", "source": "builtwith", "type": "tech_change" }
  ],
  "firmographics": "9-person seed-stage SaaS, raised 5 weeks ago",
  "technographics": "Bubble + Zapier, no observability tooling",
  "compliance": { "region": "US", "canEmail": false, "requiresOptOut": true },
  "lastTouched": "just now",
  "sourceAgent": "lead-intake",
  "needsHumanApproval": false,
  "createdAt": "2026-06-15T00:00:00.000Z",
  "updatedAt": "2026-06-15T00:00:00.000Z"
}
```

## Guardrails

- Do not invent a contact name, title, or any fact a source did not give. Missing stays missing.
- Do not set `buyerTier`, `readiness`, or final budget fields. That is the classifier's job.
- Do not write a record without the `compliance` envelope. Compliance is set before any send.
- Do not set `canEmail: true` off a provider's "verified" label alone.
- Do not create a duplicate when a record for the domain or company already exists. Merge instead.
- Do not overwrite the existing `leads` array. Preserve it and append or merge.
