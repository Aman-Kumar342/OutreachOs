# Reddit Outreach

**Priority: Highest.** Our proven channel with an established account. Reddit is where founders vent the exact problem in the open, so signal phrases live in plain text and you can read intent before you ever message. Reddit punishes selling and rewards being genuinely useful, which suits an outcome-led, diagnosis-first position.

## When to use
- The lead-first motion (search → diagnose → outcome-offer). Reddit is the **search and diagnosis** surface.
- When the prospect has *posted the problem themselves* (highest-intent signal there is).
- Top-of-relationship: earn trust in public first, move to DM only when invited or clearly warranted.

## ICP & native filters
Where our ICP (funded / bootstrapped early-stage founders with a production-readiness problem) actually posts:

| Subreddit | What surfaces | Notes |
| --- | --- | --- |
| r/SaaS | "post-launch breaking", scaling pain, "what do we do about engineering" | friendliest to progress + asks |
| r/startups | seed-stage ops/eng questions, hiring dilemmas | stricter on promo |
| r/Entrepreneur | broad, owner pain | strict; value-only |
| r/indiehackers | bootstrapped MVP → revenue, technical debt | smaller, high-intent |
| r/ExperiencedDevs / r/cscareerquestions | "founding engineer left", hiring-vs-contract | sourcing the *gap*, not selling |
| r/webdev, r/devops, r/node, r/reactjs | concrete failure threads (load, infra) | technical proof of pain |
| r/ycombinator | batch founders, Demo Day spillover | funded ICP concentration |
| Vertical subs (r/fintech, r/healthIT, etc.) | domain-specific production constraints | match to our case studies |

Native "filters" you actually have on Reddit:
- **Sort + time:** `new` and `top: week` on the subs above to catch fresh pain.
- **Search operators:** `subreddit:SaaS "falling over"`, `title:` matching, quoted phrases.
- **Flair:** many subs flair posts ("Help", "Technical", "Build In Public"), filter to the help/technical ones.
- **Account signals on the poster:** account age, post history (is this a real founder?), whether they linked a live product.

## Research method
1. **Run the phrase dictionary** (below) as quoted searches across the target subs, `new` + `top:week`.
2. **Qualify the poster in 60 seconds:** real founder? funded or revenue-bearing? live product URL? problem matches an outcome we deliver? If yes → candidate lead.
3. **Enrich quietly:** product URL → check stack (BuiltWith), traffic (SimilarWeb), funding (Crunchbase), the founder's other profiles (Twitter/LinkedIn) to confirm budget band and reachability.
4. **Write the lead** to `state/leads.json` with the **exact quoted phrase** that triggered it (this is what the Learning loop grades), `tier`, `budgetTier`, `matchedOffer` left as a hypothesis, and `compliance { region, canEmail, requiresOptOut }`.
5. **Diagnose** before any contact: from the thread + product, write the one-line problem statement and the outcome we'd commit to.

## Signal-phrase dictionary (Reddit)
Search these as quoted strings. Tune by what converts; drop what only pulls tire-kickers.

**Production-readiness / rebuild (our core):**
- "MVP is breaking under load" · "falling over post-launch" · "held together with duct tape"
- "raised our seed and the codebase is a mess" · "tech debt from our prototype" · "need to rebuild before we scale"
- "founding engineer left" · "lost our only developer" · "inherited a codebase nobody understands"
- "no-code hit a wall" · "outgrew Bubble/Make/Zapier" · "need to move off no-code"

**Outcome / problem-led (positioning fit):**
- "spending more time firefighting than building" · "can't ship features without breaking things"
- "manual process is eating X hours" · "drowning in support/ops" · "this should be automated but"

**Buying-readiness / budget:**
- "looking for a contractor to" · "considering hiring an agency" · "should we hire FT or contract"
- "just closed our seed/Series A" · "we have budget but" · "who do you recommend for"

**Anti-signals (skip / down-weight):** "free", "equity only", "side project", "learning to code", "cheapest", students, pre-product idea-stage with no funding.

## Outreach motion
Reddit is **public-value-first, DM-second**. The 90/10 rule is real: ~90% genuine contribution, ~10% (or less) anything that points at you.

**Step 1: Public value comment.** Answer the actual question with a specific, useful reply that demonstrates you understand the problem better than anyone else in the thread. No pitch. This is the move that earns the DM.

Example public comment (no em dashes, no pitch):
> The "works in dev, dies under real traffic" pattern is almost always one of three things: synchronous work that should be queued, a missing connection pool, or N+1 queries that only bite at volume. Quick check: when it falls over, is it the DB pegging CPU or the app server running out of memory? That tells you which of the three you're in. Happy to look at the trace if you paste it.

**Step 2: Earned DM (only if invited or clearly warranted).** If they reply, ask a follow-up, or say "can you help", move to DM. Lead with their problem and an outcome, name the fit honestly, use the real cap as scarcity.

Example DM:
> Saw your thread about the MVP falling over after launch. Based on what you described it sounds like the rebuild is less "rewrite everything" and more "harden the three things that are actually breaking" so you can keep shipping. That's the kind of work we do: we diagnose the real bottleneck, commit to the outcome (it holds at your real traffic), and build the production version.
>
> Straight answer on fit: we're a good fit if you've raised or have revenue and need this to be solid in weeks, not someday. Not a fit if you're pre-revenue and want the cheapest possible patch. We only take a couple of new builds a month so I'm picky about it.
>
> If useful, send me the repo or a Loom of where it breaks and I'll tell you what I'd do, free, whether or not we work together.

Why this converts: it diagnoses (not pitches), frames the outcome, disqualifies openly, uses authentic scarcity, and offers value (a free read) before asking for anything.

**Step 3: Designated promo threads.** Where allowed, use them: r/SaaS "Share Your SaaS", r/startups "Feedback Friday", r/indiehackers promo days. Post a build-in-public *story* with real numbers, not an ad.

## What to avoid
- DMing cold off a post with a pitch and no prior value. Fastest way to get reported.
- Any comment that is clearly a setup for a pitch. Redditors smell it.
- "I build AI agents / MVPs" openers (commodity, filtered).
- Copy-pasting the same comment across threads. Detectable, bannable.
- Faking scarcity or results. Use only your real cap and real case numbers.
- Promo outside designated threads in strict subs (r/Entrepreneur, r/startups).

## ToS / compliance
- **Reading public posts and commenting is fine** and is the core of this channel.
- **Reddit content policy + per-sub rules** govern self-promo. Respect the 90/10 norm and designated promo threads. Repeated self-promo or templated DMs risk shadowban/ban.
- **DMs:** Reddit allows them, but unsolicited pitch DMs are a reportable pattern. Prefer invited DMs. Keep volume low and human.
- **No scraping at scale** against Reddit ToS; manual or API (official Reddit API, rate-limited) only. Do not automate mass DMs.
- Tag the lead `compliance.requiresOptOut` appropriately if the conversation moves to email later.

## How it writes to state
- New candidate → `state/leads.json` with envelope, `signals: [{ type: "complaint|hiring|funding", summary, sourceUrl, recencyDays }]`, the **triggering phrase**, `tier`, `budgetTier`, `compliance`.
- Phrase performance → `state/signal-dictionaries.json` (per offer): increment on reply/booked, decrement on ignored/tire-kicker. Learning loop reweights.
- Drafted DM → `state/sequences.json` / lead `messages` as `status: draft` until human-approved.

## Priority
**Run first and weight heaviest.** It is owned, proven, lowest-friction, and produces the highest-intent leads (they posted the problem). Pair with inbound build-in-public posts so your account keeps earning standing while you search.
