# Research & Enrichment Stack

**Priority: foundational (runs under every channel).** This is the data layer beneath Reddit, LinkedIn, cold email, and warm intros. Nothing here sends a message. Its job is to take a raw lead (a name, a domain, a Reddit handle, a funding press release) and return a fully enriched, tiered, compliance-tagged record that the outreach skills can act on. The differentiator is not the tools. Everyone can buy Apollo. The differentiator is that Claude reasons over the assembled signals semantically and assigns tier, confidence, budget band, and readiness, instead of keyword-matching a row, and flags what it cannot judge for a human instead of guessing.

## Role in the two-way flow

- **Lead-first (main motion):** a signal surfaces a person in pain (a Reddit thread, a funding alert). Enrichment confirms they are real, fundable, and reachable, then attaches the firmographics and technographics the diagnosis needs. Search finds the pain; enrichment qualifies the buyer.
- **Offer-first (secondary):** a productized offer needs volume into a known ICP. Enrichment is the sourcing engine: pull a segment from Apollo or Sales Navigator, enrich, tier, hand the Hot/Warm cut to outreach.

Either direction, the output is the same shape: an enriched lead in `state/leads.json` carrying the triggering signal, a tier, a budget band, and a compliance envelope. This doc is how that record gets built and trusted.

## The pipeline (read top to bottom)

```
RAW LEAD (handle / name / domain / funding event)
   │
   1. IDENTITY RESOLVE   → person ↔ company ↔ domain (Apollo / Sales Nav)
   2. FIRMOGRAPHICS      → size, funding, headcount, geo, industry
   3. TECHNOGRAPHICS     → the live stack (BuiltWith) → tier signal
   4. DEMAND / TRAFFIC   → SimilarWeb, Meta Ad Library, Bombora/6sense
   5. WATERFALL FILL     → Clay raises coverage across all of the above
   6. CLAUDE TIER-CLASSIFIER → infers tier + confidence + budget band + readiness
   │        └─ low confidence → MANUAL REVIEW queue (do not auto-tier)
   7. COMPLIANCE STAMP   → region, canEmail, requiresOptOut
   │
ENRICHED LEAD → state/leads.json
```

Steps 1 to 5 are tool work. Step 6 is the part competitors cannot copy, and the part this doc exists to protect. Steps 1 to 5 produce *facts*; step 6 produces a *judgement* and an honest confidence on that judgement.

## Our tier model (what enrichment is classifying into)

Enrichment exists to answer one question per lead: which tier, with what budget band, how ready, and how sure are we. The anchor is our ICP. Funded (pre-seed/seed/Series A) or revenue-bearing early-stage startups whose MVP or prototype is breaking, carries tech debt, or lost its builder. The broader four-tier model frames everyone else.

| Tier | Who | Primary signals enrichment looks for | Budget band |
| --- | --- | --- | --- |
| **Anchor (funded startup rebuild)** | Pre-seed/seed/Series A or revenue-bearing, MVP breaking / tech debt / lost builder | Recent round + small headcount + thin/aging stack + "founding engineer left" | Real budget, weeks-not-someday urgency |
| **T1: Local SMB** | Owner-operated services | Local footprint, light web stack, manual ops | Low, project-sized |
| **T2: Mid-market SMB** | 50 to 500 employees | Established stack, internal ops team, integration pain | Medium to high |
| **T3: D2C** | Consumer brands selling direct | Shopify + Klaviyo + heavy paid social spend | Variable, ad-spend-correlated |
| **T4: Enterprise** | 500+ | Sales Nav + Bombora/6sense intent, procurement | High, long cycle |

The anchor tier is the one we weight hardest. Most of the tool choices below are tuned to detect it: a fresh round (firmographics) plus a small team (firmographics) plus a thin or aging stack (technographics) plus a stated breakage (the search signal) is the highest-value pattern we source.

## Tool-by-tool: what each provides and which signal it owns

### Apollo: firmographics, contacts, intent (the spine)
- **Provides:** company size, headcount growth, funding stage and amount, industry, role-level contacts with titles, plus Apollo's own intent topics.
- **ICP/tier signal:** confirms the *funded* in funded-startup. Filter on recent funding stage, headcount under ~30, and founder/CTO titles to surface the anchor tier. Headcount-growth deltas separate T1 from T2.
- **Verified-email caveat (read this):** Apollo's "verified" status is a deliverability *guess*, not a guarantee. Treat it as a probability, not a fact. We re-verify before any email send and we never let an Apollo "verified" flag alone set `canEmail: true`. Catch-all domains in particular get marked unverified regardless of Apollo's label. The verified-email reality applies to every provider here, Apollo just produces the most volume so it produces the most false positives.
- **Use for:** building the initial record and the offer-first segment pulls.

### Clay: waterfall enrichment + Claygent (the coverage-raiser)
- **Provides:** waterfall enrichment. It queries provider A for a field, and if A misses, falls to B, then C, so coverage on email, phone, headcount, and funding climbs well past any single source. Claygent is its agentic web-research step: point it at a domain or a question and it reads the live site, about page, careers page, and news to fill what structured providers cannot.
- **ICP/tier signal:** Clay is how we close gaps on early-stage startups specifically, which are exactly the companies that are *thin* in Apollo and the big databases because they are new. Claygent reading a careers page that says "first engineering hire" or an about page that says "we just raised" is often the only source for the anchor signal.
- **Use for:** raising match rate on the funded-startup tier and feeding Claude clean, filled fields instead of nulls. Fewer nulls in, more confident judgement out.

### BuiltWith: technographics (the tiering workhorse)
- **Provides:** the live technology stack of a domain. Ecommerce platform, marketing automation, analytics, hosting, CDN, payment, frameworks.
- **ICP/tier signal:** this is our cleanest tier separator. Detecting **Shopify + Klaviyo** flags **T3 D2C** almost on its own. A no-code builder (Bubble, Webflow forms, Zapier-heavy) on a funded company is a screaming anchor-tier signal: they built fast, raised, and now need to move off it. A bare or aging framework with no observability tooling on a funded startup signals the tech-debt rebuild we sell. Enterprise stacks (Adobe, Salesforce, Marketo) point T4.
- **Use for:** tiering, and for the diagnosis. The stack tells the outcome story before the first call.

### SimilarWeb: traffic and ad intelligence
- **Provides:** estimated traffic, traffic sources, engagement, and ad/marketing-channel intelligence (paid vs organic mix, top channels).
- **ICP/tier signal:** traffic separates revenue-bearing from pre-revenue when funding data is silent. Real, growing traffic on a small-headcount company is the revenue-bearing anchor signal. A heavy paid-search/paid-social mix corroborates T3 D2C. Near-zero traffic plus a recent round means very early, judge readiness carefully.
- **Use for:** the revenue-bearing leg of the anchor definition and corroborating D2C ad-spend.

### Meta Ad Library: D2C ad spend (free, public, underused)
- **Provides:** every active ad a brand is running on Meta, publicly, for free. Ad creative, how long ads have run, how many are live.
- **ICP/tier signal:** the sharpest **T3 D2C** spend signal we have. A brand running dozens of live ads with long run-times is spending real money on acquisition, which means revenue to protect and an ops/conversion surface worth hardening. Pair with BuiltWith Shopify/Klaviyo detection and the T3 call is high confidence.
- **Use for:** confirming D2C spend and sizing the budget band on T3 without paid data.

### Bombora / 6sense: third-party intent at scale
- **Provides:** aggregated third-party intent. Which companies are researching topics across the web, surge scores by topic.
- **ICP/tier signal:** mostly a **T4 enterprise** and upper-T2 instrument, where buying committees research before they ever raise a hand. Less useful for the anchor tier (a two-founder startup does not generate a Bombora surge), so we weight it lightly for our core ICP and lean on it only when working the enterprise edge.
- **Use for:** account-level intent on larger targets, never as the sole signal for small startups.

### LinkedIn Sales Navigator: the trigger feeder
- **Provides:** the richest filterable people-and-company surface. Recent funding, headcount growth, hiring, role changes, and "posted on LinkedIn" filters.
- **ICP/tier signal:** this is our funding-and-hiring **trigger** source, not a conversation channel (see `linkedin.md`). Sales Nav filters surface the two anchor triggers cleanly: recently-funded small companies, and companies posting a "founding engineer" or "first backend hire" or "contract developer" role. Those two filters alone produce a high-density anchor-tier list.
- **Use for:** sourcing trigger lists that then flow through the full enrichment pipeline above.

## The differentiator: Claude reasons over the signals (the tier-classifier skill)

Every tool above outputs rows. The naive build matches keywords on those rows: "industry == SaaS, headcount 10 to 50, set tier = startup." That mis-tiers constantly, because the *meaning* lives in the combination, not any single field. A 12-person company with a fresh seed round, a Bubble stack, and a "founding engineer left" Reddit post is a near-certain anchor lead. A 12-person company with a mature stack, flat traffic, and no round is not. Keyword matching cannot tell those apart. Semantic reasoning can.

The **tier-classifier skill** runs after enrichment:

1. **Input:** the assembled, waterfall-filled signal bundle for one lead. Firmographics, technographics, traffic, ad presence, intent, and the original triggering signal text.
2. **Claude infers, with reasoning:**
   - **tier** (anchor / T1 / T2 / T3 / T4), justified against the actual signals
   - **confidence** (high / medium / low) on that tier call
   - **budgetTier** (a band, e.g. 2000 / 5000 / 10000, the same scale `leads.json` already uses)
   - **readiness** (are they in active pain now, or just a fit on paper)
3. **Output contract:** tier + confidence + budget band + readiness + a one-line rationale citing the signals it used.

**The honesty rule that makes this safe:** when confidence is low, Claude does **not** auto-tier. It routes the lead to a **manual-review queue** with its uncertainty stated ("recent round but no traffic and a catch-all email domain, could be anchor or pre-revenue, needs a human look"). Mis-tiering is worse than no-tiering. A mis-tiered lead wastes an outreach slot, sends the wrong message, and corrupts the Learning loop's phrase grades. Flagging for review costs sixty seconds of human time and keeps the data clean. This maps to `needsHumanApproval` and `confidence` on the lead record. Low confidence sets `needsHumanApproval: true`.

Example rationale Claude would attach:
> Anchor tier, medium confidence. Seed round 5 weeks ago (firmographics) plus 9 employees (firmographics) plus Bubble + Zapier stack (BuiltWith) plus the triggering Reddit phrase "outgrew Bubble, need to move off no-code." Budget band 10000, readiness high (active stated pain). Email unverified on a catch-all domain, re-verify before send.

That rationale is what a human reads at approval, and what `delivery-learning` later checks against the outcome to grade whether the signals predicted a real buyer.

## Signal-phrase / query layer (build on signal-dictionaries.json)

Enrichment is not pure phrase search like Reddit, but the tool filters are the structured equivalent of the phrase dictionary, and they grade the same way. These build on `state/signal-dictionaries.json` (`dict-production-rebuild`).

**Apollo / Sales Navigator filter recipes (anchor tier):**
- Funding stage in (Pre-Seed, Seed, Series A) AND announced in last 90 days AND headcount under 30
- Job-posting filter: title contains "founding engineer" OR "first backend" OR "contract developer" OR "rebuild"
- Title in (Founder, Co-Founder, CTO, Technical Co-Founder) at companies under 30 headcount

**BuiltWith technographic queries (tier separators):**
- `shopify AND klaviyo` → strong T3 D2C
- `bubble OR webflow-forms OR (zapier AND make)` on a funded company → anchor (move-off-no-code)
- `NOT (datadog OR sentry OR newrelic)` on a funded startup with real traffic → tech-debt rebuild candidate

**Meta Ad Library:** brand name → count live ads, read run-times. >20 long-running live ads → confirmed T3 spend.

**SimilarWeb:** domain → growing traffic + small headcount → revenue-bearing anchor; paid-heavy channel mix → corroborates T3.

These structured queries carry phrase weights too. When a "founding engineer" Sales Nav pull converts, that filter's weight rises in the dictionary just as a Reddit phrase would. The Learning loop grades native filters and quoted phrases on the same scale.

**Anti-signals (down-weight or skip at enrichment, mirrors the dictionary):** equity-only, side project, learning-to-code, cheapest, pre-product idea-stage with no funding and no traffic. If firmographics show no round and SimilarWeb shows no traffic, the lead is pre-revenue idea-stage. Down-weight unless a strong stated pain overrides.

## Compliance: sourcing vs sending (different rules)

Keep these separate. The validator enforces the split before anything leaves the building.

**Sourcing (reading and enriching) follows each provider's ToS and platform terms:**
- **Apollo, Clay, BuiltWith, SimilarWeb, Bombora/6sense:** licensed data products. Use within plan limits and license terms. Clay's Claygent reads public web pages, keep it to public pages and respect robots/rate limits.
- **Meta Ad Library:** public by design, free to read, no scraping-at-scale abuse.
- **LinkedIn / Sales Navigator:** **no scraping.** Sourcing is manual-assisted or via sanctioned API/export paths only. This is the strictest surface in the stack. Automated LinkedIn scraping violates terms and risks the account. Treat Sales Nav as a filter-and-read tool, not a bulk extractor.

**Sending (separate, later, and stricter) follows GDPR / CAN-SPAM / CASL plus each channel's DM rules:**
- Every enriched lead carries `compliance { region, canEmail, requiresOptOut }`. Enrichment *sets* these; it does not get to skip them.
- **`region`:** drives the regime. EU/UK → GDPR legitimate-interest basis documented, opt-out honored. US → CAN-SPAM (valid physical address, working opt-out). Canada → CASL (consent posture, stricter).
- **`canEmail`:** starts `false`. It only flips `true` after a real email verification at send time, never off a provider's "verified" label alone. The verified-email caveat is a compliance control, not just a deliverability one. An unverifiable or catch-all address stays `canEmail: false`.
- **`requiresOptOut`:** set `true` for cold email regions that require it; the sequence then must carry an opt-out line.
- **Human-approved every send.** Enrichment hands a draft-ready record to outreach; a human still approves the actual send. The system never auto-sends off an enrichment result.

## How it writes to state

- **`state/leads.json`**: the primary output. Each enriched lead carries `tier`, `budgetTier`, `matchedOffer` (hypothesis from the diagnosis), `confidence` (Claude's tier confidence), `signals` (the triggering signal plus the firmographic/technographic facts that supported the tier call, with `sourceUrl`), `needsHumanApproval` (true when confidence is low), `sourceAgent: "lead-intelligence"`, and the `compliance { region, canEmail, requiresOptOut }` envelope. This matches the existing record shape exactly, enrichment just fills it richly and honestly.
- **`state/signal-dictionaries.json`**: native filter recipes and BuiltWith/Sales Nav queries live alongside the quoted phrases per offer (`platformQueries`). The Learning loop reweights both on the same scale: a filter that sources converters gains weight, a filter that pulls tire-kickers loses it. Phrase weights and filter weights are graded identically.
- **`state/sequences.json`**: enrichment does not draft messages. It hands the diagnosed, tiered lead to `outreach-sales`, which composes the draft (`status: draft`) from the matched signal plus the enriched facts. The enriched record is what makes a draft cite a *specific researched fact* and clear the personalization bar.
- **`state/source-weights.json`**: channel and provider weights that `delivery-learning` updates as it sees which enrichment sources predicted real buyers.
- **Manual-review queue**: low-confidence classifications surface for a human via `needsHumanApproval: true` rather than auto-tiering.

## Priority

**Foundational, not a channel.** This layer does not get its own send weight because it sits under all of them. Weight the *tools within it* to our model: BuiltWith and Sales Nav filters carry the most weight because technographics and funding/hiring triggers are the cleanest anchor-tier separators. Apollo is the volume spine. Clay is the coverage-raiser that makes thin early-stage startups legible. SimilarWeb and Meta Ad Library own the D2C tier. Bombora/6sense stay light, they are enterprise instruments and our core ICP is too small to generate their signal. Above every tool sits the tier-classifier: the moment enrichment becomes judgement instead of rows, and the moment we choose to flag uncertainty rather than fake confidence. That choice is the whole point of the layer.
