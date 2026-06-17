# LinkedIn Outreach

**Priority: High, as a trigger-FEEDER.** LinkedIn is not where our prospects talk; it is where their *changes* are recorded. Funding rounds, "founding engineer" job posts, headcount jumps, and "started a new role" events surface here cleanly and early. Our job on LinkedIn is to **detect the trigger, build the lead, then cross-reference that founder to the channel where they actually speak (Reddit/Twitter)** and start the conversation there. Treat LinkedIn as a structured signal source first and a (low-volume, high-care) messaging surface second.

## Role: feeder, not conversation surface

Reddit and Twitter are diagnosis surfaces, the founder posts the problem in their own words and you read intent before you message. LinkedIn is the opposite: people perform here, they rarely vent. What LinkedIn gives you that nothing else does is **clean, structured, recent change-events** tied to a real identity, a company, a headcount, and a funding stage.

So the motion is:

```
LinkedIn / Sales Navigator  ->  detect trigger (funding | hiring | founder moved | rebuild post)
        ->  write lead to state/leads.json with the trigger + compliance
        ->  enrich: company stack, funding stage, founder's other profiles
        ->  CROSS-REFERENCE the founder to Reddit/Twitter (where they talk)
        ->  start the conversation on THAT channel if they are active there
        ->  only message ON LinkedIn when they are not reachable elsewhere
```

The feeder writes the lead; the *conversation* usually happens on a higher-intent channel. When LinkedIn is the only reachable surface, the messaging rules below apply and you slow down.

## When to use

- **Trigger detection (main use).** Funding announcements and hiring posts are the two strongest top-of-funnel events for our ICP. LinkedIn records both faster and more reliably than most sources.
- **Identity resolution.** You found a problem post on Reddit under a pseudonym; LinkedIn confirms it is a real funded founder and gives you their company, stage, and stack.
- **Reachability of last resort.** When a qualified founder has no public Reddit/Twitter footprint, a contextual connection plus a trigger-led message is the path.

Do **not** use LinkedIn as a cold-pitch broadcast surface. That is the fastest way to get restricted, and it is off-position for us.

## ICP and the Sales Navigator filters that matter

Our anchor ICP: **funded (pre-seed / seed / Series A) or revenue-bearing early-stage startups whose MVP or prototype is breaking, carries tech debt, or just lost its builder.** Within the broader 4-tier model (T1 local SMB, T2 mid-market SMB, T3 D2C, T4 enterprise), LinkedIn is strongest for the funded-startup rebuild segment and for T2/T4 where decision-makers actually keep profiles current.

Sales Navigator is the sanctioned tool here (more below in ToS). The filters that earn their keep:

| Filter | Set to | Why it matters for us |
| --- | --- | --- |
| **Company headcount** | 2 to 10, and 11 to 50 | Post-MVP funded startups live here. Above 50 they usually have an eng org. |
| **Recent funding events** | "Received funding in past 90 days" / funding stage Seed, Series A | The single highest-value trigger. Fresh capital plus a fragile codebase is our exact moment. |
| **Job opportunities / hiring** | "Hiring on LinkedIn" + the title searches below | A company posting for builders is naming its own gap. |
| **Geography** | Match to our compliance posture (see ToS) | Region drives `compliance.region` and consent rules on the lead. |
| **Current title (founder side)** | Founder, Co-Founder, CEO, CTO, Head of Engineering | The person who feels the rebuild pain and signs. |
| **Changed jobs in past 90 days** | On | "Just became CTO / Head of Eng" often inherits a codebase nobody understands. High-intent. |
| **Posted on LinkedIn recently** | On | Founders posting about scaling or rebuild pain are warm; their post is your specific fact. |
| **Years in current company** | Under 2 | Filters to early-stage builders, not entrenched enterprise roles. |

Combine, do not stack everything. Two strong filters (e.g. *funded in 90 days* + *headcount 2 to 50*) beat eight weak ones.

## The two trigger searches (run these)

### 1. Recently-funded companies (funding trigger)

The core feeder query. In Sales Navigator, Account search:

- **Recent funding events = past 90 days**, stage **Seed** or **Series A**
- **Headcount 2 to 50**
- Geography matched to compliance posture

Then for each account, open **people** and filter to **Founder / Co-Founder / CTO**. Cross-reference the round against Crunchbase (see `crunchbase` in the signal dictionary) for amount and lead investor. A seed round under roughly the pre-Series-A band, with a live product, is a textbook fit: they built fast, raised, and now the prototype has to hold.

What you are looking for in the post or company update: a funding announcement *plus* any public evidence the product already exists (a live URL, a launch, a "we shipped" note). Funding alone is a maybe; funding plus a shipped-but-fragile product is the lead.

### 2. Hiring posts (builder-gap trigger)

Job-post and people search for the exact roles that mean "we have a build gap and budget":

- **"founding engineer"** (they lost or never had their core builder)
- **"contract developer" / "contract software engineer"**
- **"fractional CTO"** (they know they need senior architecture, not a full hire)
- **"rebuild" / "rewrite"** in a job description body
- **"take over our codebase" / "inherit our platform"**

A company posting for a *founding engineer* months after a funded launch is telling you the original builder is gone and the codebase is now someone else's problem. That maps straight onto our "founding engineer left" and "inherited a codebase nobody understands" phrases. A *fractional CTO* post is a signal they want senior judgment on a per-engagement basis, which is exactly the diagnosis-plus-outcome shape we sell.

### 3. Founder posts about scaling / rebuild pain (the talking minority)

A minority of founders do vent on LinkedIn. Filter **posted recently = on** and watch for the rebuild language. When you find one, the post itself is your specific researched fact, and you can engage publicly first (below). These are the rare LinkedIn leads where the conversation can legitimately start on-platform.

## Signal-phrase dictionary (LinkedIn)

LinkedIn search is weaker than Reddit's quoted-string search, so split phrases into **two buckets**: structured-event triggers you filter on, and free-text phrases you scan posts and job descriptions for. Build on `state/signal-dictionaries.json` (`dict-production-rebuild`); the Learning loop grades each by what converts and reweights.

**Structured-event triggers (filter, do not search as text):**
- Received funding in past 90 days (Seed / Series A)
- Changed jobs in past 90 days into Founder / CTO / Head of Engineering
- Headcount 2 to 50 with a hiring post open

**Free-text phrases (scan posts and job descriptions):**
- "founding engineer" · "contract developer" · "fractional CTO" · "hiring our first engineer"
- "need to rebuild before we scale" · "rebuild our platform" · "rewrite" · "take over our codebase"
- "scaling pains" · "outgrew our MVP" · "technical debt" · "our prototype was built fast"
- "just raised" · "thrilled to announce our seed" (pair with evidence of a live product)

**Anti-signals (skip or down-weight):** "unpaid", "equity only", "internship", "looking to learn", agencies pitching in comments, idea-stage with no product, "cheapest", enterprises with a real eng org already (they want staff aug, not diagnosis).

Note: phrases shared with the seed dictionary (`need to rebuild before we scale`, `founding engineer left`) already carry weights and are tagged for LinkedIn. Treat LinkedIn matches as **feeder-strength** signals: they justify creating the lead, but the conversion usually happens after cross-referencing to a talk channel, so grade them on whether the *cross-referenced* outreach booked, not on a LinkedIn reply alone.

## Research and cross-reference method

1. **Run the two trigger searches** in Sales Navigator (funding, hiring). Save them as lead lists so new matches surface over time.
2. **Qualify in 60 seconds:** real funded or revenue-bearing startup? Live product? Headcount in band? Trigger recent (inside 90 days)? Problem plausibly maps to a rebuild or production-readiness outcome? If yes, candidate lead.
3. **Enrich:** product URL to check stack (BuiltWith), traffic (SimilarWeb), funding amount and investor (Crunchbase), and the founder's **other profiles**. This is the load-bearing step: find their Reddit or Twitter handle.
4. **Cross-reference to the talk channel.** If the founder is active on Reddit or Twitter, that is where the conversation should start (their words are there, intent is readable, and our position lands best in public). LinkedIn fed the lead; the higher-intent channel closes it. See [reddit.md](reddit.md) and twitter-x.md.
5. **Write the lead** to `state/leads.json` with the **triggering event** as the signal, `source: "linkedin"`, a `crossRefChannel` pointing at where you will actually talk, `tier`, `budgetTier`, a `matchedOffer` hypothesis, and `compliance { region, canEmail, requiresOptOut }`.
6. **Diagnose before any contact:** from the trigger plus the product, write the one-line problem statement and the outcome we would commit to. No diagnosis, no message.

## Outreach motion (when LinkedIn is the messaging surface)

Use this only when the founder is not reachable on a higher-intent channel, or when they posted the rebuild pain on LinkedIn itself. The motion is value-first and trigger-led, never an instant pitch.

**Step 1: Engage with their post first (when there is one).** A specific, useful comment on their funding or scaling post earns the connection. No pitch. Same logic as the Reddit public-comment move: prove you understand the problem before you ask for anything.

Example comment on a "just raised our seed" post (no em dashes):
> Congrats on the round. The honest hard part of this stage is usually that the thing that got you funded was built to prove the idea, not to take the traffic the round is supposed to buy. If you hit that, the fix is normally hardening the two or three things that actually break, not a full rewrite. Happy to share what we usually see go first.

**Step 2: Contextual connection request.** Reference the specific trigger. A connection note that cites a real fact gets accepted and sets up a non-cold message. Keep it short, no pitch in the note.

Example connection note (no em dashes, under the character limit):
> Saw you just raised your seed and you are hiring a founding engineer. I work specifically with funded teams whose first build needs to hold once real traffic shows up. Would like to connect.

**Step 3: First message, led with the trigger and the outcome.** After they accept, the first message names their trigger and the outcome they want. The tech comes later, if at all.

Example first message (no em dashes):
> Thanks for connecting. The reason I reached out: a seed round plus a founding-engineer search usually means the product is live and working, but the person who built it is leaving or already gone, and now the codebase has to survive new traffic without the one person who understood it. That specific gap is what we do. We diagnose what is actually fragile, commit to the outcome (it holds at your real load and a new engineer can work in it), and build the production version.
>
> Straight answer on fit: we are a good fit if you have raised or have revenue and need this solid in weeks, not someday. Not a fit if you are pre-revenue and want the cheapest patch. We only onboard two new builds at a time, so I am picky about it.
>
> If it is useful, send me the repo or a short Loom of where it strains and I will tell you what I would do first, free, whether or not we work together.

**Step 4: InMail, only when warranted.** Use a paid InMail only when the person is genuinely high-fit, not a connection, and unreachable elsewhere (a CTO who just inherited a funded codebase, no Reddit/Twitter footprint). Same rule: lead with the trigger and the outcome, name fit honestly, real cap as scarcity. Never spend an InMail on a generic pitch; the response rate and the position both suffer.

Example InMail opener (no em dashes):
> You stepped into the Head of Engineering role at [company] a few weeks after their seed round. The pattern there is almost always inheriting a codebase that was built fast to raise, with the original builder gone. If that is where you are, the first 30 days are about finding what actually breaks before you commit to a roadmap. That diagnosis is the work we do, and I am happy to do the first pass with you for free.

Why these convert: each leads with the **prospect's trigger and outcome**, not "we build X." The tech is named only after the problem is. Fit is stated openly (good fit / not a fit), scarcity is our **real two-onboarding cap**, and value (a free read) is offered before any ask.

## What to avoid

- **Instant pitch on connect.** Connecting and immediately pitching is the single most reported pattern on LinkedIn and is off-position for us. Earn the message with a contextual note first.
- **Automation tools and scrapers.** LinkedIn's User Agreement prohibits automated connecting, messaging, and scraping. Tools like Phantombuster, Dux-Soup, Expandi, LinkedHelper, and similar are explicitly against ToS and get accounts restricted or permanently banned. **Manual plus Sales Navigator only.** No exceptions.
- **Template-plus personalization.** A template with a merged first name and company is detected and filtered by our own personalization bar. Every message must cite a **specific researched fact** (their round, their job post, their inherited role, their scaling post) or it does not send.
- **Treating LinkedIn as the conversation by default.** Most of the time the founder talks somewhere else. Feed the lead, cross-reference, and move to where they actually are.
- **High-volume connection blasting.** LinkedIn rate-limits and weekly-caps invitations. Low volume, high relevance. Quality of the trigger over quantity of invites.
- **Banned phrasing.** No "10x", no "guaranteed ROI", no "seamless / revolutionary / transformation", and no em dashes anywhere in outreach copy.

## ToS and compliance

**Sourcing (reading and enriching):**
- LinkedIn aggressively prohibits **scraping and automation**. The sanctioned path is **Sales Navigator plus manual review**. Do not deploy bots, headless scrapers, or auto-connect tools. This is both a ToS rule and a brand-risk rule for us.
- Cross-referencing a founder's *public* Reddit/Twitter activity is fine and is governed by those platforms' ToS (see [reddit.md](reddit.md) and twitter-x.md), not LinkedIn's.
- Enrichment via Crunchbase / BuiltWith / SimilarWeb follows each provider's own terms; use sanctioned access, not scraping.

**Sending (DM and InMail rules plus consent law):**
- Connection requests, messages, and InMail follow LinkedIn's messaging policy: relevant, low-volume, human, no automation. Respect invitation and message rate limits.
- Every send is **human-approved** (`approvalPolicy`). Outreach copy lives as `draft` until a human approves it.
- Every lead carries `compliance { canEmail, requiresOptOut, region }`. LinkedIn messaging itself is not email, so CAN-SPAM does not govern the InMail, but **the moment the conversation moves to email**, GDPR / CAN-SPAM / CASL apply and `canEmail` plus `requiresOptOut` must be satisfied before any email send. The validator blocks ineligible sends.
- For EU/UK founders, set `compliance.region` accordingly and treat consent conservatively; a LinkedIn connection is not email consent.

## How it writes to state

- **New trigger → `state/leads.json`** with the envelope, `source: "linkedin"`, `signals: [{ type: "funding" | "hiring" | "jobChange" | "complaint", summary, sourceUrl, recencyDays }]`, the **triggering event** recorded as the signal (not a paraphrase), `crossRefChannel` (e.g. `"reddit"` or `"twitter"`) pointing at where the conversation will actually happen, `tier`, `budgetTier`, and `compliance { region, canEmail, requiresOptOut }`.
- **Cross-reference link:** when the same founder is found on a talk channel, link the LinkedIn-sourced lead to that channel's lead rather than duplicating, so the conversation and the trigger stay on one record.
- **Phrase and trigger performance → `state/signal-dictionaries.json`** (`dict-production-rebuild`): increment LinkedIn-tagged phrases and triggers on a booked or replied **cross-referenced** outreach, decrement on ignored or tire-kicker. The Learning loop reweights. Grade LinkedIn on whether it fed a lead that converted downstream, not on a LinkedIn reply in isolation.
- **Drafted connection note / first message / InMail → `state/sequences.json`** (or the lead's `messages`) as `status: draft` until human-approved.

## Priority

**High, as a feeder.** Weight LinkedIn heavily for **trigger detection** (funding and hiring are our two best top-of-funnel events) and lightly as a **conversation surface**. In practice: run the two trigger searches on a regular cadence, write the leads, cross-reference each founder to Reddit or Twitter, and start the conversation on the highest-intent channel they are active on. Reddit and inbound stay at the top of the funnel; LinkedIn and Crunchbase sit just under them as the funding-trigger feeder that keeps the pipeline supplied with funded, fundable, reachable leads.
