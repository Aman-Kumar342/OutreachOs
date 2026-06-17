# Forums & Communities (Indie Hackers, Hacker News)

**Priority: Medium.** Async public communities beyond Reddit where founders narrate the production-readiness problem out loud, usually with numbers attached. Lower volume than Reddit, higher intent per post, and a stricter value-first culture. You earn standing by being useful in public for weeks, then the DM or profile click is invited rather than forced. This channel rarely produces fast wins; it produces credible ones.

## Why this channel exists (and where it sits)

Reddit is our search-and-diagnose surface and our highest-weighted channel. Communities like Indie Hackers and Hacker News overlap with it but differ in three ways that change the motion:

- **Identity is persistent and reputational.** On HN your karma and comment history are visible; on Indie Hackers your profile shows your own build story and revenue milestones. People judge you by your track record in the community, not just your one comment. This rewards a real account that has contributed for a while and punishes a fresh account that shows up to pitch.
- **Build-in-public is the native currency.** Indie Hackers founders post MRR screenshots, churn numbers, and "month 3 retrospective" threads. Hacker News surfaces "Show HN" launches and "Ask HN" problem threads. The expected contribution is a *story with real numbers*, not advice-shaped marketing.
- **Self-promo norms are explicit and enforced socially.** HN flags and dead-comments anything that reads like an ad within minutes. Indie Hackers tolerates more self-reference but only inside designated areas. A drive-by link gets you ignored at best and downvoted-into-oblivion at worst.

So the role here is **standing-building plus diagnosis**, feeding the same lead-first motion (signal → diagnose → outcome-offer). It is slower than Reddit but the leads who reach out after seeing your work arrive pre-qualified and warm.

## When to use

- The **lead-first** motion when the prospect has posted a build-in-public retrospective, a "Show HN" launch, or an "Ask HN" question that *names the production-readiness problem* (scaling, a rewrite, a builder who left, a no-code wall).
- When you want **compounding standing**, not a single send. A genuinely useful HN comment or IH retrospective keeps earning over months.
- As the **second touch** after Reddit or Twitter surfaced the same founder. Cross-platform confirmation (they posted launch pain on Reddit *and* an MRR-stall retrospective on IH) is a strong qualify.
- Top-of-relationship only. Move to DM or profile link when invited, when they ask "how would you fix this", or inside a designated promo thread.

## Where our ICP posts the problem

| Community | Native area | What surfaces | Self-promo norm |
| --- | --- | --- | --- |
| **Indie Hackers** | Main feed + groups (Building in Public, Developers, Growth) | MVP-to-revenue pain, "rebuilt our stack", churn/scaling retrospectives, "lost my technical cofounder" | Self-reference OK in your own posts and group threads; overt selling in others' threads is frowned on |
| Indie Hackers | "Looking for a cofounder / hiring" + "Share your project" | founder needs a builder, or shipped fast and now stuck | Designated; a build-story with numbers is welcome here |
| **Hacker News** | **Show HN** | launches built fast, often "v1 held together with X" in the comments | Show HN is *for* your own thing; commenting on others' is value-only |
| Hacker News | **Ask HN** | "how do we scale past N", "rewrite vs refactor", "our prototype is buckling" | Strict value-only; no links to you unless asked |
| Hacker News | "Who is hiring" / "Who wants to be hired" (monthly) | startups hiring founding/contract engineers = the *gap* we fill | Read-only sourcing signal, not a place to post |
| **Niche founder forums** | e.g. Lobsters (eng-heavy), Geekbot/maker Slacks, Y Combinator's Bookface (alumni only), Megamaker/WIP, Discord build channels | domain-specific production constraints, peer help | Per-forum; most are value-only with one designated promo channel |
| Vertical communities | fintech/healthtech/devtool Slacks and Discords | compliance + reliability pain that matches our case studies | Usually a single `#showcase` or `#self-promo` channel; respect it |

**Sourcing note on "Who is hiring":** the monthly HN "Who is hiring" thread is a sourcing goldmine, not a posting surface. A startup posting for a "founding engineer" or "contract developer to harden our platform" is naming our exact ICP gap. Read it, enrich the company, and approach the founder through a channel where outreach is welcome (their site, a warm path, or an invited DM). Do not reply to a hiring post with a pitch.

## Reading intent: qualify in 90 seconds

1. **Is this our ICP?** Funded (pre-seed/seed/Series A) or revenue-bearing. On IH the MRR number tells you; on HN the launch and the founder's other comments tell you. Skip pre-revenue idea-stage and "learning to code" accounts.
2. **Is the production-readiness problem real and named?** A retrospective that says "we hit 400 paying users and the app started timing out" is gold. A generic "how do I get users" is not our lane.
3. **Is the poster reachable and real?** Persistent profile, live product URL, consistent history. On HN, check their comment history for a real person; on IH, check the profile and the linked product.
4. **Enrich quietly** off the public product URL: stack (BuiltWith), traffic trend (SimilarWeb), funding (Crunchbase), the founder's Twitter/LinkedIn to confirm budget band and reachability. Reading public profiles and the public product is fine; do not scrape at scale.
5. **Write the lead** to `state/leads.json` with the exact triggering phrase, the source URL, `tier`, `budgetTier` as hypothesis, and `compliance { region, canEmail, requiresOptOut }`.

## Signal-phrase dictionary (Communities)

Build on `state/signal-dictionaries.json` (`dict-production-rebuild`, platform `communities`). Search these as quoted strings via each community's search and via site-scoped web search (`site:news.ycombinator.com "..."`, `site:indiehackers.com "..."`). Community language skews more numeric and retrospective than Reddit's raw venting, so the phrases differ in flavor.

**Production-readiness / rebuild (our core):**
- "rewrote our entire backend" · "had to rebuild from scratch" · "our prototype is buckling"
- "tech debt from our prototype" · "the MVP that got us here won't get us there"
- "MVP is breaking under load" · "started timing out at scale" · "outgrew Bubble / moving off no-code"
- "lost my technical cofounder" · "founding engineer left" · "inherited a codebase nobody understands"

**Build-in-public / retrospective framing (IH-native):**
- "month N retrospective" · "what I'd do differently" · "lessons from scaling to $Xk MRR"
- "we hit N users and everything broke" · "growing faster than we can ship" · "spending more time firefighting than building"

**Buying-readiness / the gap:**
- "Who is hiring" posts seeking "founding engineer" / "contract developer to harden" / "rebuild our platform"
- "looking for a contractor to rebuild" · "should we hire FT or contract" · "just raised and need to scale the product"

**Anti-signals (skip / down-weight):** "free", "equity only", "side project", "learning to code", "cheapest", "looking for a cofounder to build my idea" (pre-product), students, idea-stage with no funding or revenue.

> Grade these by what converts. A phrase that pulls a real funded founder who replies gets weighted up; a phrase that only surfaces tire-kickers gets weighted down. The Learning loop does this per offer in `signal-dictionaries.json`.

## Outreach motion

The rule of thumb mirrors Reddit's 90/10 but the public-value half is heavier and slower here: contribute genuinely for weeks, share at least one real rebuild story with numbers, and let the DM or profile click be *earned*. Standing first, conversation second.

### Step 1: Build standing with a real rebuild story (the move that earns everything else)

Post or comment a build-in-public story with actual numbers and actual tradeoffs, no pitch. This is what makes a later DM credible. It works because it demonstrates you understand the production-readiness problem better than anyone else in the thread, and it does it through evidence rather than claims.

Example Indie Hackers post in a build-in-public group (no em dashes, no pitch):

> Postmortem on a rebuild we did for a seed-stage SaaS that hit a wall at ~500 paying users. Symptom: dashboard load times went from 200ms to 9s and support tickets tripled. It looked like "we need to rewrite everything." It was not. Three things were actually breaking: N+1 queries on the main list view, no connection pooling, and a sync export job blocking the request thread. We queued the export, added the pool, and fixed the two worst queries. Load times back under 300ms, no rewrite, two weeks. The lesson I keep relearning: "rewrite the whole thing" is almost always three specific bottlenecks wearing a trenchcoat. Happy to go deeper on the diagnosis method if useful.

Example Hacker News comment on an "Ask HN: rewrite vs refactor?" thread:

> The useful question is not "rewrite or refactor", it is "which three things are actually on fire right now". Most prototype-to-production pain I see is concentrated: a couple of pathological queries, a missing queue, a deploy story that nobody can reproduce. If you can name the top three failure modes from real traffic, you almost never need a full rewrite. If you genuinely cannot name them, that is the actual problem to fix first, because you are flying blind. What does it look like when it falls over: DB CPU pegged, app server out of memory, or latency creeping?

### Step 2: Earned DM or profile reply (only when invited or clearly warranted)

If they reply, ask a follow-up, or say "how would you fix this", move to a direct message. Lead with their problem and the outcome, name the fit honestly, use the real cap as scarcity.

Example DM to an Indie Hackers founder who posted an MRR-stall + scaling retrospective:

> Read your month-6 retrospective. The part where you hit 500 users and load times blew up is a pattern we deal with a lot, and based on what you described it sounds less like "rebuild everything" and more like hardening the two or three things that are actually breaking under real traffic, so you can keep shipping features instead of firefighting. That is the work we do: diagnose the real bottleneck, commit to the outcome (it holds at your real load), and build the production version.
>
> Straight answer on fit: we are a good fit if you have revenue or have raised and you need this solid in weeks, not someday. We are not a fit if you want the cheapest possible patch or you are pre-revenue. We cap at 8 clients and only onboard 2 at a time, so I am picky about what we take.
>
> If it is useful, send me the repo or a Loom of where it breaks and I will tell you what I would actually do, free, whether or not we work together.

Example reply to a "Show HN" where the comments reveal the v1 is fragile (stay in-thread, no DM yet, value-first):

> Congrats on shipping. One thing from the comments stood out: a few people hit timeouts on the export. If you are seeing that under any real concurrency, it is usually the export running inside the request instead of a background job, and it is a one-evening fix that buys you a lot of headroom before you have to think about bigger architecture. Happy to look at the trace if you want a second pair of eyes.

### Step 3: Designated promo areas

Use the areas built for it, and only those. Indie Hackers "Share your project" and the relevant groups, a vertical Slack's `#showcase` or `#self-promo` channel, a "Who wants to be hired" style thread where appropriate. Post a build-in-public *story with numbers and a real outcome*, not an ad. The story format that works: a named problem, the false assumption, the real diagnosis, the outcome with a metric, and an offer to go deeper. That is the same shape as Step 1, placed where self-reference is welcome.

## What to avoid

- **Drive-by links.** Dropping a link to yourself in someone else's thread with no prior value. On HN this gets flagged and killed in minutes; on IH it gets ignored. Fastest way to burn the account.
- **Overt selling outside designated areas.** "We build production MVPs, DM me." Commodity opener, instantly filtered, and against the culture.
- **"I build AI agents / MVPs" openers.** Leads with the deliverable instead of their problem. Wrong altitude and wrong channel norm.
- **Pitching into "Who is hiring" or "Ask HN" threads.** These are for the poster's stated purpose. Source from them, do not pitch into them.
- **Copy-pasting the same comment or story across communities.** Detectable, reputation-destroying, and on HN it is shadow-killable.
- **Faking numbers or scarcity.** Use only real case numbers and our real 8-client / 2-onboarding cap. A made-up MRR figure in a community of people who live in those numbers is the fastest way to get caught.
- **Templated DMs.** A message that does not cite a specific researched fact (their retrospective, their launch, their stated bottleneck) does not send. Template-plus-name is forbidden.

## ToS / compliance

**Sourcing (reading and enriching).**
- Reading public posts, comments, profiles, and the linked public product is fine and is the core of this channel.
- Respect each community's self-promo rules. HN guidelines flag and penalize promotional behavior; Indie Hackers and most Slack/Discord forums designate where self-promo belongs. Stay inside those.
- **No scraping at scale.** Use the community's own search and official APIs where available (HN has a public API), rate-limited and manual-assisted. Do not automate mass collection or mass DMs.
- Alumni-only or invite-only spaces (Bookface, gated Slacks) are sourced only if we have legitimate access; treat their content as private to that space.

**Sending (DMs and replies).**
- Every send is **human-approved** (`approvalPolicy`). Outreach copy lives as `draft` until a human approves it.
- Prefer **invited** DMs. Unsolicited pitch DMs violate the culture and, where the conversation moves to email, must respect GDPR / CAN-SPAM / CASL. The lead carries `compliance { canEmail, requiresOptOut, region }` and the validator blocks ineligible sends.
- If a community's DM feature exists, keep volume low and human. Mass or templated DMs are against the norm and often against ToS.
- Tag `compliance.requiresOptOut` and set `region` correctly when a thread moves to email later.

## How it writes to state

- **New candidate →** `state/leads.json` with the envelope, `signals: [{ type: "complaint|hiring|funding|launch", summary, sourceUrl, recencyDays }]`, the **exact triggering phrase**, `tier`, `budgetTier`, and `compliance { region, canEmail, requiresOptOut }`. A cross-platform confirm (same founder seen on Reddit/Twitter) is noted in the lead so it qualifies higher.
- **Drafted DM or reply →** `state/sequences.json` (or the lead's `messages`) as `status: draft` until human-approved.
- **Phrase performance →** `state/signal-dictionaries.json`, platform `communities`: increment the phrase weight on reply/booked, decrement on ignored/tire-kicker. The `delivery-learning` loop reweights per offer.
- **Channel weight →** feeds `source-weights.json` so the system knows how much to lean on communities versus Reddit/LinkedIn for our model.

## Priority

**Medium, and run as a compounding second channel, not a first.** Reddit is weighted heaviest because it is owned, proven, and surfaces the rawest real-time pain. Communities sit below it because volume is lower and the time-to-trust is longer: you have to build standing before the channel pays. But the leads it produces arrive warmer and pre-qualified, and a strong HN comment or Indie Hackers retrospective keeps earning standing for months, which is why it pairs naturally with the inbound / build-in-public motion. Work it in parallel with Reddit at the top of the funnel; use cross-platform confirmation to promote a lead's score; never let it become a place where you drive-by sell.
