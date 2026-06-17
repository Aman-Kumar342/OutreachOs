# Launch-Window Outreach (Product Hunt / Demo Day / BetaList)

**Priority: Medium.** This is a *timing* channel, not a search channel. The signal here is a date, not a phrase. A launch is a public, dated event that lets us predict when production pain arrives, then show up at exactly that moment. We do not pitch at the launch. We log the launch, set a timer, and re-engage 3 to 6 months later when "shipped fast" has quietly become "now it's breaking."

## The core insight: launch day is the wrong day

Every other channel reads pain that is already happening. Launch-window reads pain that *has not happened yet but is nearly certain to*. That changes everything about timing.

On launch day the founder is euphoric, drowning in upvotes, congrats, and "how did you build this so fast" replies. They are not thinking about load, tech debt, or the contractor who built their prototype and disappeared. A diagnosis-led message that day reads as a buzzkill or, worse, as one of fifty vendors spamming the comments. You lose the lead permanently.

The pattern we are betting on is real and dated:
- **Launch (week 0):** shipped fast, often on no-code or a thrown-together stack, to hit the launch date.
- **Honeymoon (weeks 0 to 8):** it mostly works, traffic is bursty, the founder is selling and fundraising, not maintaining.
- **The wall (months 3 to 6):** real usage arrives, the fast-built thing starts failing under load, the prototype's shortcuts become tech debt, and frequently the person who built it (agency, freelancer, founding engineer) is gone or stretched. *This is our window.*

So there are two ways to play this channel, and we run both:

1. **The timer play (primary).** Log every fundable launch into a watchlist on launch day. Do nothing. Re-engage on a 90 to 150 day timer with a message that references their specific launch and names the production problem that is now likely real.
2. **The early-rebuild-signal play (secondary).** Watch the same founders' public activity (Twitter, Reddit, changelog, status page, hiring posts) *between* launch and the timer firing. If a rebuild signal fires early ("our Show HN is melting", "founding engineer left", a status page full of incidents), jump the timer and engage now. The dated launch is still the personalization anchor, but the live pain is the trigger.

## Sources to watch (and what each tells you)

| Source | What it is | What surfaces | ICP fit |
| --- | --- | --- | --- |
| **Product Hunt** | Daily launch board | Date, product, makers, tagline, comments, often the stack ("built with") and traffic spike | Strong. Filter to funded or clearly revenue-bound makers, skip side projects. |
| **YC / accelerator Demo Day** | Cohort launch event | A whole batch of funded startups launching/raising at once, with dates and one-liners | Strongest. Demo Day cohorts are pre-seed/seed by definition, our exact ICP. |
| **BetaList** | Pre-launch / early-stage directory | Very early products seeking first users, founder + product + stack hints | Mixed. Earlier than PH, so the wall comes later; good for filling the timer pipeline. |
| **Hacker News (Show HN)** | Self-launch posts | "Show HN: we built X", plus the comment thread where scaling and architecture get critiqued in public | Strong for technical pain; the comments often *pre-diagnose* the rebuild. |
| **Accelerator demo pages / batch lists** | Techstars, a16z speedrun, regional accelerators | Public cohort rosters with funding status | Strong, same logic as YC. |

The unifying property: **every entry carries a launch date.** That date is the only input the timer needs.

## Building the watchlist (the actual mechanics)

The watchlist is a parked-lead pipeline. A launch enters as a low-priority lead with a future "engage on" date, sits dormant, and gets promoted to Hot when either the timer fires or an early rebuild signal interrupts.

**1. Capture on launch day (no contact).** For each fundable launch, record:
- Product name + live URL + the launch source and **launch date** (this date drives the timer).
- Makers / founders and their reachable profiles (Twitter, LinkedIn, the contact on the site).
- The one-line of what they shipped, in their words, for later personalization.
- A first stack read: PH "built with", BuiltWith on the live URL, "Powered by Bubble/Softr/Webflow" footers. No-code or obvious-prototype stacks raise the rebuild probability and the priority.

**2. Qualify for fundability fast.** Funded (Demo Day, a visible raise, Crunchbase) or clearly revenue-bearing? If it is a hobby project or pre-funding idea with no path to budget, log it at low weight or skip. Anchor to our ICP: funded pre-seed/seed/Series A or revenue-bearing early-stage startups whose fast-built MVP is the thing that will break.

**3. Set the timer.** Default re-engage window: **launch date + 90 to 150 days.** Tighten to ~75 days for obvious-prototype / no-code stacks (they hit the wall sooner) and loosen toward 180 for products that launched on a more solid stack. Write the planned engage date onto the lead.

**4. Watch quietly between now and then.** Light monitoring of the founders' public surfaces so an early signal can pre-empt the timer (see signal section). No outreach during this window unless an early rebuild signal fires.

**5. On fire (timer or early signal):** promote to Hot, enrich (traffic via SimilarWeb, funding stage, current stack, who is maintaining it), write the one-line problem statement and the outcome we would commit to, then draft the message. Every send is human-approved.

## The signal / trigger section (what to track per source)

Two trigger types: the **timer** (a date) and the **early rebuild signal** (live evidence the wall arrived ahead of schedule).

**Timer trigger (the default):**
- `engageOn = launchDate + 90..150d`. The phrase dictionary below is not used to *find* these leads; it is used to *write* to them once the timer fires.

**Early rebuild signals to monitor per source (any one jumps the timer):**
- **Twitter/X:** the same founder posting "we're getting hammered", "scaling is harder than building", "anyone know a good backend contractor", "rewriting our MVP", a public incident or apology for downtime.
- **Reddit:** the founder (or a teammate) posting our core phrases in r/SaaS, r/startups, r/indiehackers ("falling over post-launch", "raised our seed and the codebase is a mess").
- **Hacker News:** Show HN comments that flagged an architecture problem the founder admitted to; a later "we had to rewrite" follow-up.
- **Status page / uptime:** a public status page (status.theirdomain) accumulating incidents, or the site visibly erroring under a traffic spike.
- **Hiring:** a new job post for "founding engineer", "senior backend", or "contract developer" 2 to 4 months after launch. This is the loudest early signal that the original builder is gone or underwater.
- **Changelog / product:** launch momentum stalls (no shipped features for weeks) right as usage climbs, a classic "can't ship without breaking things" tell.

**Launch-window phrase additions (build on `signal-dictionaries.json`).** These are timing-and-launch-specific phrases to feed back into the production-rebuild dictionary for the `launch-window` platform, scored by what converts:
- "since our Product Hunt launch" · "after our launch it" · "we shipped fast for launch and now"
- "Show HN melting / hugged to death" · "launch traffic took us down"
- "built it for Demo Day, now it needs to be real" · "the demo worked, production doesn't"
- "we cut corners to launch" · "launch was the easy part" · "post-launch the cracks are showing"

**Anti-signals (skip or hold):** side project / "weekend build", pre-funding idea-stage, "free", "open source for fun", a maker who launched and abandoned (no activity since), agencies launching their own product (not a buyer).

## Outreach motion

The timer fires. You now write ONE message that does three things in order: **reference their specific launch (the dated, researched fact that earns the open), name the production problem that is now likely real, and lead to the outcome.** The tech comes last, if at all.

**Example timer message (no em dashes, problem-led):**
> Saw you launched [Product] on Product Hunt back in March. Looked like a strong launch, the traffic in your first week thread was no joke.
>
> The reason I'm reaching out now rather than then: the products that ship that fast usually hit a wall around now, three or four months in, when real usage shows up and the parts that were built to make the launch date start cracking. Slow under load, hard to add features without breaking something, or the person who built it has moved on.
>
> If any of that is happening, the work we do is the fix for it: we diagnose what is actually breaking, commit to the outcome (it holds at your real traffic and you can ship again), and build the production version. Not a rewrite for its own sake, just the parts that are failing.
>
> Straight answer on fit: good fit if you've raised or have real revenue and need this solid in weeks. Not a fit if it's still a side project or you want the cheapest patch. We only take on a couple of new builds a month, so I'm honest about whether it's worth your time.
>
> If it's useful, send me the live URL or a Loom of where it slows down and I'll tell you what I'd do, free, whether or not we work together.

**Example early-signal message (signal fired before the timer):**
> Congrats on the [Product] launch last month. Saw your post about getting hammered by the traffic and the backend buckling.
>
> That's almost always one of a few things at this stage: synchronous work that should be queued, no connection pooling, or queries that only bite at volume. It's fixable without throwing away what you built. The way we work is we find the actual bottleneck, commit to the outcome (it holds at your real load), and build the production version of just the parts that are breaking.
>
> Good fit if you've raised or have revenue and need it stable fast. We cap new builds at a couple a month. Happy to look at where it falls over first, free, and tell you straight what I'd do.

Why these convert: the launch reference is a *specific researched fact*, not template-plus. The message leads with the founder's problem and the outcome, names fit honestly with "good fit / not a fit", uses our real cap as genuine scarcity, and offers a free read before asking for anything. The timing itself is the empathy: showing up at the wall, not at the party.

## What to avoid

- **Pitching at launch.** The single biggest mistake on this channel. They're euphoric and you're noise. Log it, wait.
- **Generic congrats with no substance.** "Congrats on the launch! We build production systems, let's chat." This is template-plus and it does not send. If you can't name their specific launch and the specific likely problem, there is no message.
- **"We build MVPs / AI automations" openers.** Commodity framing, instantly filtered. Lead with their problem.
- **Spamming the launch comment thread.** Visible, reportable, and it burns the lead and our reputation.
- **Firing the timer blind.** Before you send, re-check the lead is still alive (still operating, still fundable, didn't already hire a team). A dead or scaled-past lead wastes the touch.
- **Treating BetaList like Product Hunt.** BetaList is earlier; the wall is further out. Set a longer timer, don't engage too soon.
- **Faking the timing.** Don't claim you "noticed they were struggling" if you didn't. Use only the real launch date and any real signal.

## ToS / compliance

**Sourcing (reading and enriching):**
- Product Hunt, BetaList, Hacker News, and accelerator/Demo Day pages are **public**; reading launches and recording the public maker info is fine. Respect each platform's API terms and rate limits; manual or sanctioned-API capture only, no mass scraping.
- Enrichment (BuiltWith, SimilarWeb, Crunchbase, the founder's public profiles) follows each tool's terms. Confirm fundability and reachability without harvesting at scale.

**Sending (the outreach itself):**
- Every send is **human-approved**. The draft sits as `status: draft` until a person approves it.
- Each lead carries `compliance { canEmail, requiresOptOut, region }`. If we reach by email, CAN-SPAM / GDPR / CASL apply: legitimate-interest or consent basis, real identity, working opt-out, and `requiresOptOut` honored. EU/UK/Canada leads get the stricter treatment.
- Platform DMs (PH, Twitter) follow that platform's DM rules; prefer the most appropriate reachable channel, keep volume low and human, never automate mass DMs.
- A launch being public is permission to *read*, not permission to *spam*. The compliance envelope governs every send regardless of how public the launch was.

## How it writes to state

- **Launch watchlist → `state/leads.json`.** Each captured launch becomes a lead with `signals: [{ type: "launch", summary: "Launched [Product] on Product Hunt", sourceUrl, launchDate, recencyDays }]`, a parked status, `tier`, `budgetTier`, an `engageOn` date (`launchDate + 90..150d`), the first stack read, and `compliance { region, canEmail, requiresOptOut }`.
- **Timer / early-signal fires → promote to Hot.** The timer (or an interrupting early signal, which appends a second `signal` of type `complaint` / `hiring`) flips the lead to Hot and triggers diagnosis + draft. The triggering signal (launch date or the specific early phrase) is stored because the Learning loop grades it.
- **Drafted message → `state/sequences.json`** (or the lead's `messages`) as `status: draft` until human-approved.
- **Phrase performance → `state/signal-dictionaries.json`.** The launch-window phrases and the timer-window length feed back per offer: increment on reply/booked, decrement on ignored/tire-kicker. The Learning loop reweights, including *learning the optimal re-engage delay* (does 90 or 150 days convert better, and does it differ for no-code vs solid stacks).

## Priority

**Medium, and run in parallel as a slow-burn pipeline.** It does not produce leads today the way Reddit does; it produces a *dated future pipeline* you seed now and harvest in 3 to 6 months. Its strengths are ICP precision (Demo Day cohorts are funded by definition) and timing (you arrive exactly at the wall, which is a strong open). Weight it below Reddit and inbound and below warm intros for convert rate, but above pure cold email, because the launch reference is a built-in, specific, hard-to-ignore personalization anchor and the wall is a near-certain, well-timed pain. Keep the watchlist always-on; the cost to log a launch is tiny and the timed re-engagement is high-quality.
