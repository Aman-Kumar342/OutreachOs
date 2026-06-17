# Funding Triggers (Crunchbase / Accelerators / News)

**Priority: Highest as a feeder, not as a motion.** This is not a place you send messages. It is the source that powers the whole funnel. Fresh funding is the cleanest buying signal we have: new money means new buying capacity, and a recently-funded pre-seed/seed startup is our ICP by definition. The trigger fires here, then gets routed to the channel where the founder actually talks. Treat this doc as a monitoring and enrichment system that manufactures high-intent leads for Reddit, Twitter, LinkedIn, and warm intros to act on.

## Why funding is the trigger that matters

A funding event tells us three things at once, and all three are the things every other channel is trying to infer indirectly:

- **Budget exists now.** A seed round is a dated, public fact that money just landed. We do not have to guess at budget band; the round size implies it.
- **A production-readiness problem is probably forming.** The classic arc: raise on a prototype or MVP, get told to "scale," discover the thing that won the demo cannot take real traffic or real users. The money and the problem arrive together. A pre-seed/seed company that raised on an MVP is, statistically, our exact rebuild customer six weeks later.
- **A buying window just opened.** Post-raise is when a founder is actively deciding where to spend: first hires, contractors, infrastructure. We want to be in the consideration set during that window, not after they have committed the budget elsewhere.

The logic in one line: **recently-funded pre-seed/seed = the ICP definition, and new money = new capacity to buy the outcome.** Everything below is about catching that event early and turning it into a real conversation on a channel that converts.

Important framing: a funding event is a *hypothesis*, not a qualified lead. It says "budget + likely problem." It does not yet say "this specific founder has this specific pain." The cross-reference step (below) is where the hypothesis becomes a real, diagnosable lead. A raise on its own is a "Warm" market signal; a raise plus a founder publicly describing a scaling or rebuild problem is a "Hot" lead.

## Sources, ranked by how we actually use them

| Source | What it gives | How we use it | Access reality |
| --- | --- | --- | --- |
| **Crunchbase** | Funded companies, round stage, amount, date, investors, founder names | Primary list of "who just raised." Filter to pre-seed/seed, recency window | Paid tiers / Crunchbase API (Basic/Enterprise). ToS limits redistribution and scraping |
| **YC / accelerator batch lists** | Whole cohorts of funded, early, builder-heavy founders | Highest-density ICP source. Each batch is a pre-qualified list | YC public batch directory, Techstars/500/a16z speedrun pages. Public to read |
| **Funding newsletters** | Curated "X raised seed" digests, often before Crunchbase updates | Fastest fresh-signal feed; cheap to monitor daily | Axios Pro Rata, Term Sheet, StrictlyVC, Dealroom digests, regional ones |
| **SEC filings (Form D)** | Legal record of a US raise, often the earliest public trace | Catch raises that have not hit news yet; confirm amount band | EDGAR full-text search, free. Form D = exempt-offering filing |
| **"X raised seed" news / press** | Founder quotes, what they raised for, sometimes the stack | Diagnosis fuel: what they say they will build tells us the problem | TechCrunch, trade press, the company's own announcement post |
| **PitchBook** | Deep round + investor data | Cross-check and enrich when Crunchbase is thin | Expensive; use only if access exists. Treat as enrichment, not primary |
| **Product Hunt / Demo Day** | Launched-fast products, often funded | Pairs with launch-window.md; 3-6 months post-launch is rebuild season | Public. See launch-window.md for the timing play |

Practical default for a 2-person studio: **batch lists + funding newsletters + Form D as the free, fast daily layer; Crunchbase API as the structured backbone; PitchBook only if a seat exists.** Do not build the whole thing on a paid API we have to babysit.

## Monitoring method (the daily/weekly loop)

This runs as a standing research job, not a campaign. The output is candidate leads, not messages.

1. **Pull the fresh-funding window.** Each run, collect raises from the last 14 days (tunable) at pre-seed/seed stage. Crunchbase filter set:
   - **Funding type:** Pre-Seed, Seed (Series A as a secondary, lower-weight band).
   - **Announced date:** last 14 / 30 days.
   - **Round size:** roughly $250k to $5M (the band where there is budget but no large internal team yet).
   - **Headcount:** under ~25 (small enough that there is no platform team to absorb the rebuild internally).
   - **Industry:** map to our four tiers and to verticals we have proof in (fintech, healthIT, D2C, dev tools).
2. **Layer the free feeds on top.** Same window from funding newsletters and Form D full-text search, to catch what Crunchbase has not indexed yet. Newsletters often beat the database by days.
3. **First-pass qualify each company (60 seconds).** Is there a live product URL? Pre-seed/seed (not growth/PE)? Small team? Product is software we could plausibly harden? Not an anti-signal (deep-tech with a 5-year research horizon, pure hardware, agency, or a company explicitly hiring a big in-house team)? If yes, it becomes a *candidate*.
4. **Enrich quietly.** For each candidate: product URL → stack check (BuiltWith), traffic band (SimilarWeb), confirm round details (Crunchbase/Form D), and pull the founder's reachable profiles. This sets `tier`, `budgetTier`, and `region`.
5. **Cross-reference to where they talk** (the step that makes this channel worth running, detailed next).
6. **Write the market signal and, where a founder is reachable with stated pain, the lead** to state, with recency attached. A bare raise writes a market signal; a raise + a reachable founder + an inferable problem writes a Hot/Warm lead.

## Cross-referencing a funded founder to a real conversation

A name in a database is not a conversation. The entire value of this channel is the bridge from "Acme raised $1.2M seed on Tuesday" to "the Acme founder is on Reddit right now describing the exact problem we fix." That bridge is the work.

For each funded founder, resolve their public presence and look for stated pain:

- **Founder name + company → profiles.** From the Crunchbase/news founder name, find their Twitter/X, LinkedIn, GitHub, and any Reddit handle. Confirm it is the same person (bio mentions the company, links match).
- **Twitter/X:** check their recent threads and the launch/announcement thread. Founders narrate the build in public. A raise tweet followed weeks later by "rewriting half of this" is the exact arc we want. Feeds into twitter-x.md.
- **Reddit:** search the founder's handle and the company name in our target subs. If they posted "raised our seed and the codebase is a mess" in r/SaaS, the funding trigger and the highest-intent text signal are the same person. That is a top-priority lead, and Reddit (our proven channel) owns the conversation. Feeds into reddit.md.
- **LinkedIn:** check the company's recent job posts. A post-raise listing for a "founding engineer" or "contract developer to rebuild" is a hiring-shaped confirmation of the gap. Feeds into linkedin.md as a trigger.
- **Warm path:** check the investor and any shared connections. A raise announces the investor publicly; if we have any path to that investor or an existing portfolio founder, the warm intro converts far better than any cold touch. Feeds into warm-intro.md.

The decision after cross-referencing:

- **Founder found + already venting the problem publicly** → route to that platform's doc as a **Hot** lead. The funding event is the *why now*; their own words are the *what*.
- **Founder found, reachable, but no stated pain yet** → **Warm** lead. We have budget + likely-problem but no public diagnosis. Wait for a signal, or lead with the funding fact carefully (see below).
- **No reachable founder / no public presence** → keep as a **market signal** only. It informs targeting and the Buying-Signal agent's sense of where money is moving; it does not become an outreach lead.

## Using the funding fact in a message (without being creepy)

We rarely *open* with "I saw you raised." A raise is public, but leading with it can read as surveillance and it is not the prospect's problem, it is their event. The order still holds across every channel: **lead with the problem and the outcome, reveal the trigger only as context.** The funding fact is the reason the timing is right, not the hook.

When a funded founder has *also* stated a problem, anchor on the problem and let the raise sit quietly underneath as the reason it is worth solving now:

> Saw your note about the platform creaking as you onboard the first real cohort of users. That is the classic post-raise pinch: the thing that won the round was built to demo, not to take load. The work here is usually less "rewrite everything" and more "harden the two or three things actually breaking" so you can keep onboarding without it tipping over. That is what we do: diagnose the real bottleneck, commit to the outcome that it holds at your real numbers, and build the production version.
>
> Straight answer on fit: good fit if you have raised and need this solid in weeks, not someday. Not a fit if you want the cheapest possible patch. We take a couple of new builds at a time, so I am picky about it. If useful, send a Loom of where it breaks and I will tell you what I would do, free, either way.

If the only signal is the raise itself (no stated pain), the funding fact can be the context, but the message still leads with the *problem we predict*, framed as a question, never as an assumption that they are failing:

> Congrats on the seed. The reason I am reaching out: the few weeks after a raise are usually when whatever got built fast starts showing its seams under real usage. If that is on your radar, the thing we do is harden the specific parts that break first so scaling does not stall on infrastructure. If it is not a problem yet, ignore me. If it is, I will give you a free read on where the risk is.

Notice both: no em dashes, no "10x," no fake urgency, real cap as the only scarcity, problem-and-outcome first, tech named only after the problem. The raise is never the whole message.

## Signal phrases this channel feeds (funding-flavored)

This channel mostly produces *market signals* and *cross-reference targets*, but it has its own phrase set: the language of raises and post-raise pain. We search these in news, newsletters, Form D titles, and founder posts, and we build them onto `state/signal-dictionaries.json` (the seeded `dict-production-rebuild` dictionary already lists the `crunchbase` query strategy; these phrases extend it).

**Funding-event phrases (the "why now"):**
- "raised our seed" · "closed our pre-seed" · "announcing our $___ seed" · "we raised to build"
- "backed by [accelerator/fund]" · "joining [YC/Techstars] batch" · "Form D filed"

**Post-raise production pain (funding + problem, the Hot combination):**
- "raised our seed and the codebase is a mess" · "now we have to actually scale this" · "built it to demo, not to scale"
- "need to rebuild before we scale" · "hiring our first engineer to fix the MVP" · "the prototype that got us funded won't hold up"

**Hiring-shaped confirmation (post-raise listings):**
- "founding engineer" (new post, funded company) · "contract developer to rebuild" · "fractional CTO to harden the platform"

**Anti-signals (down-weight or skip):** growth-stage / Series B+ (likely has a platform team), deep-tech with a multi-year research horizon, pure hardware, agencies/studios raising, "hiring a 10-person eng team" (they are building in-house), grants/non-dilutive only with no product, and the seeded anti-signals (free, equity-only, side project, cheapest, pre-product idea stage).

Phrase weights here are graded by the Learning loop exactly as on every other channel: a funding phrase that repeatedly produces leads that *book* gets weighted up; one that only pulls tire-kickers gets weighted down.

## How it routes into the system

This channel sits *upstream* of the Buying-Signal agent and feeds it, rather than running its own send motion:

- **Funding monitor (this doc)** produces candidates with a funding signal + recency.
- **Buying-Signal / `lead-intelligence` agent** ingests them, runs the cross-reference, qualifies, and decides market-signal vs Warm lead vs Hot lead.
- **`outreach-sales`** composes the message *only on the routed channel* (Reddit/Twitter/LinkedIn/warm), from the diagnosed problem + closest proof, with the funding fact as context. Nothing sends from here directly.
- **`delivery-learning`** grades which funding sources and funding phrases actually converted, and reweights.

So the funding event never becomes a cold blast. It becomes a reason to look for the founder where they already talk, and a timing flag on the eventual message.

## Access & compliance

Sourcing and sending are separate, as on every channel.

**Sourcing (reading and enriching funding data):**
- **Crunchbase:** use the official API under the licensed tier. The ToS restricts scraping and redistribution; do not redistribute Crunchbase data or republish it. Store only what we need to act (company, stage, date, founder name, links) and treat it as licensed input, not our dataset.
- **PitchBook:** licensed only; respect seat terms; enrichment use only.
- **YC / accelerator batch pages, news, newsletters:** public to read. Reading is fine. Do not scrape at scale against site ToS; manual-assisted or sanctioned feeds (RSS, official APIs, newsletter inboxes) only.
- **SEC EDGAR / Form D:** public record, free, fine to read and search.
- **Founder profile cross-reference:** follows each destination platform's ToS (Reddit/Twitter public reading is fine; LinkedIn enrichment needs a sanctioned path, per linkedin.md).

**Sending (when a lead routes to a channel):**
- Governed by the destination channel's rules plus GDPR / CAN-SPAM / CASL. Every send is human-approved.
- A founder's name being in Crunchbase is **not** consent to email them. Storing a funding signal does not set `canEmail = true`. Email eligibility is decided at the destination channel, region-aware.
- **GDPR on stored data:** funded founders include EU/UK people. We hold a lawful-basis (legitimate interest) record only, keep the stored fields minimal, tag `region`, set `requiresOptOut` for EU/UK/Canada, and honor erasure requests. The funding signal is market intelligence; it does not by itself authorize a cold email to an EU person.
- Every lead carries `compliance { canEmail, requiresOptOut, region }` before any send is composed; the validator blocks ineligible sends.

## How it writes to state

- **Market signal (raise, no reachable founder):** writes to `state/leads.json` as a low-commitment market entry, or to the market layer the Buying-Signal agent reads, with `signals: [{ type: "funding", summary: "Seed $1.2M, [investor], [date]", sourceUrl, recencyDays }]`. Recency is first-class: a 3-day-old raise outranks a 40-day-old one; we decay weight as the window ages.
- **Warm / Hot lead (raise + reachable founder, with or without stated pain):** writes a full `state/leads.json` envelope with the **funding signal**, any **cross-referenced problem signal** (the founder's quoted post, with its sourceUrl), `tier`, `budgetTier` (informed by round size), `matchedOffer` as a hypothesis (usually `Production rebuild`), `region`, and `compliance { canEmail, requiresOptOut, region }`. The routed channel is recorded so the right doc's motion runs.
- **Phrase performance:** funding and post-raise phrases write to `state/signal-dictionaries.json` (extending `dict-production-rebuild`), graded by the Learning loop: increment on reply/booked, decrement on ignored/tire-kicker.
- **Drafts:** any message composed on the routed channel lives in `state/sequences.json` / the lead's `messages` as `status: draft` until a human approves it. Nothing auto-sends from a funding trigger.

## Priority

**Run as the standing feeder that fills the top of the funnel; weight the resulting leads high but route them, never blast them.** Funding is the highest-precision *timing* signal we have, but its leads only convert when crossed with a real channel: a funded founder venting on Reddit is the single best lead the system can produce. So we weight the *source* heavily and the *raw raise* lightly, and let the cross-reference decide. In the model's sequencing this sits beside LinkedIn as the funding-trigger layer (per the README), feeding Reddit (our proven, heaviest channel), Twitter, and warm intros. Recency dominates: this channel is only as good as how fresh the money is.
