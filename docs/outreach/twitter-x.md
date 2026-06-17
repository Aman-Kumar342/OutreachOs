# Twitter / X Outreach

**Priority: High.** The public builder-pain channel. Founders narrate the build in real time here, so the win and the pain live in the same thread: "we shipped" on top, "and now it keeps falling over" three replies down. X rewards out-diagnosing in the open and converts that into an invited DM. It is not our proven channel (Reddit is) and the DM surface is half-closed, so we run it third: search the public pain, reply with a better diagnosis than anyone in the thread, earn the DM.

## When to use
- The **lead-first** motion (search → diagnose → outcome-offer). On X the public reply *is* the diagnosis step, done in front of an audience.
- When a founder has posted a launch win or a "we shipped the MVP" milestone and the production reality is starting to bite. The gap between the celebration and the first bug reply is our window.
- As a **standing-builder** play: our own build-in-public account is what makes a later DM land. On X you cannot just appear in someone's DMs cold and be credible. You earn the open inbox first.

## Where our ICP actually is
Funded (pre-seed/seed/Series A) or revenue-bearing early-stage founders concentrate in a few predictable places on X:

| Surface | What surfaces there | How to work it |
| --- | --- | --- |
| **#buildinpublic** | Daily founder pain, MRR updates, "shipped X today", "everything is on fire" | Highest-density founder-pain tag. Filter by `min_faves` so you read the posts with reach. |
| **YC batch / Demo Day spillover** | New-batch founders, "we just launched", funded ICP concentration | Build a **List** of the current batch; watch their launch threads for the pain underneath. |
| **"Show HN" / launch crossposts** | Founders pushing a just-built product, fielding bug reports in replies | The reply thread under a launch is where the real production pain leaks out. |
| **Founder/VC reply networks** | Replies to seed-fund announcements ("excited to back...") | The funded founder is named in the announcement. Funding = budget band confirmed. |
| **Indie/SaaS founder circles** | `@levelsio`-adjacent builders, SaaS founders posting scaling pain | Smaller, high-intent, technical enough to admit the MVP is breaking. |
| **Tech-stack hashtags** (#nextjs, #supabase, #nocode) | Concrete failure posts (load, infra, "migrating off Bubble") | Technical proof of pain; pairs with our rebuild offer. |

The move that separates X from Reddit: on Reddit the founder *posts the problem* as a problem. On X the founder posts a **win**, and the problem is hiding in the replies and the follow-up thread a day or a week later. Read the thread, not just the headline tweet.

## Native search you actually use
X advanced search (`twitter.com/search-advanced` or the operators inline) is the core sourcing tool. The real operators:

- **`from:` / `to:`**: `from:someFounder` to read a specific founder's recent posts; `to:ycombinator` to find founders replying to YC.
- **`since:` / `until:`**: `since:2026-05-01` to keep results fresh. Pair with launch dates: a launch in May, search the founder's posts `since:` a few weeks later to catch the post-launch pain.
- **`min_faves:` / `min_replies:`**: `"falling over" min_faves:10` cuts noise to posts with real reach and a live thread to reply under.
- **Quoted phrases**: `"keeps going down"` `"shipped the MVP"` exact-match the pain language (see dictionary below).
- **`filter:replies` / `-filter:replies`**: `filter:replies` surfaces the pain buried in reply chains under a launch; `-filter:replies` finds the top-level launch posts.
- **`filter:links`**: founders posting a live product URL. A linked product = something real to diagnose and enrich.
- **`lang:en`**: keep results in a language we operate in.

**Combine them:** `#buildinpublic "keeps going down" min_faves:5 since:2026-06-01 lang:en` returns funded-ish builders, with reach, complaining about uptime, recently. That is a lead, not a keyword.

**Build Lists (the durable asset):**
- A **"Funded founders"** List seeded from seed-round announcements and the current YC batch. Watch this List's timeline daily; it is a pre-qualified ICP feed.
- A **"Launched, hardening soon"** List of founders who shipped in the last 1 to 3 months (they built fast, the production bill comes due next).
- Lists are private by default. Use private Lists so the people on them are not notified they are being watched.

**Watch the reply threads.** When a funded founder posts "we shipped," the diagnostic gold is in: their own follow-up replies ("ok this broke"), the bug reports from early users, and their answers to "how's it holding up?" Set the launch posts aside and check back in days, not minutes.

## Signal-phrase dictionary (X-flavored)
Search these as quoted strings, usually with `min_faves:` and a `since:` window. X language is shorter and more in-the-moment than Reddit, so the phrases are punchier. These extend `dict-production-rebuild` in `state/signal-dictionaries.json`; the Learning loop reweights by what converts.

**Production-readiness / it's breaking (our core):**
- `"our app keeps going down"` · `"keeps going down"` · `"server keeps crashing"` · `"site is down again"`
- `"having scaling problems"` · `"can't handle the traffic"` · `"buckled under load"` · `"falling over"`
- `"shipped the MVP now what"` · `"MVP is held together with"` · `"the codebase is a mess"`
- `"prototype turned into our prod"` · `"need to rebuild this properly"` · `"tech debt is killing us"`

**Lost the builder / hiring the gap:**
- `"hiring a founding engineer"` · `"our technical cofounder left"` · `"lost our only dev"` · `"looking for a contract dev"`
- `"need a senior eng who can"` · `"who do you use for backend"`

**Just-launched / funded (timing + budget):**
- `"we shipped"` · `"just launched on Product Hunt"` · `"v1 is live"` (then read for the pain in the thread)
- `"excited to share we raised"` · `"closed our seed"` · `"now hiring"` (funding = budget band)

**Anti-signals (skip / down-weight):** "free", "equity only", "side project", "learning to code", "no budget", "just for fun", students, idea-stage with no product link, anyone pitching a course or audience-growth scheme. These pull tire-kickers and audience-farmers, not buyers.

## The outreach motion: public diagnosis, then invited DM
X DMs are the hard constraint. Most founders run a **closed inbox** (DMs only from people they follow) or a partly-open one. You frequently cannot DM cold even if you wanted to. That constraint is a feature here: it forces the motion that actually works.

**Step 1: The value reply (or quote-tweet) that out-diagnoses the thread.**
Reply publicly to the pain with a sharper read than anyone else in the thread. Name the likely cause, give a fast way to confirm it, offer to look. No pitch, no link, no "we do this." This is the move that earns the DM and, because it is public, earns standing with everyone else watching the thread.

Example value reply to a founder posting "ugh our app keeps going down since launch, no idea why" (no em dashes, no pitch):
> The "fine in dev, dies after launch" pattern is usually one of three: synchronous work that should be queued, no connection pool so the DB maxes out connections, or N+1 queries that only hurt at real volume. Fast check: when it goes down, is the database pegged on CPU/connections, or is the app server running out of memory? That single answer tells you which of the three you're in. Paste the error or a graph and I'll narrow it.

Why it works: it diagnoses better than the thread, it is specific to *their* symptom, it gives them something useful for free, and it makes the founder want to keep talking. Use a **quote-tweet** instead of a reply when you want your own audience to see the diagnosis too (it doubles as build-in-public proof). Use a plain **reply** when you want to stay low-key inside their thread.

**Step 2: The invited DM.**
Move to DM only when the founder replies, asks a follow-up, says "can you look," or opens their DMs / follows you back. Lead with their problem and the outcome, name the fit honestly, use the real cap.

Example DM (after the founder replied "yeah it's the DB connections, any idea how to fix without rewriting everything?"):
> Good news: what you described is a harden, not a rewrite. The fix is usually a connection pool plus moving the slow writes off the request path, so you keep shipping instead of stopping for a month. The way we work: we find the actual bottleneck, commit to the outcome (it holds at your real traffic), and build the production version of just the parts that are breaking.
>
> Straight read on fit: good fit if you've raised or have revenue and need this solid in weeks. Not a fit if you're pre-revenue and want the cheapest patch. We only onboard two new builds at a time so I'm honest about whether it's worth it.
>
> If it's useful either way, send the repo or a Loom of where it falls over and I'll tell you exactly what I'd do, free, whether or not we work together.

Every example here cites a **specific researched fact** (their exact symptom, their stated cause). A merged-name template does not send.

## The build-in-public flywheel (what makes DMs land)
On X, our own account is part of the funnel, not a vanity project. A cold DM from an account with no signal gets ignored or reported. A DM from someone whose timeline is full of real production-rebuild war stories reads as a peer, and often the founder has already opened their inbox or followed back by then.

The flywheel:
- Post our own build-in-public content: real rebuild stories with real numbers ("took a seed-stage app from crashing at 200 concurrent users to holding 5k, here's the three things that were actually wrong"). No "10x", no hype, just the diagnosis and the fix.
- Quote-tweet diagnoses (Step 1) so they land on our own timeline as proof.
- Founders who saw the public reply, then see the timeline, arrive at the DM pre-warmed. The DM is now a continuation, not a cold open.
- This compounds: standing on X is the asset that makes the *next* hundred replies land harder.

## What to avoid
- **Pitching in replies.** A reply that is a setup for a sale gets ignored and quietly tanks your standing. The reply is value-only. Always.
- **Mass DM / DM automation.** Against X ToS and a fast route to a locked account. Every DM is hand-written off a specific thread.
- **Generic praise replies** ("great launch! 🚀"). Adds nothing, reads as audience-farming, earns no DM.
- **"I build MVPs / AI agents / automations"** openers. Commodity language, instantly filtered. Lead with their problem.
- **DMing cold into a closed-inbox stranger** even when technically possible. Earn the reply first.
- **Copy-pasting the same reply across threads.** Detectable, and X will flag it as spam.
- **Faking scarcity or numbers.** Use only the real 8-client / 2-onboarding cap and real case results.
- **Replying to the launch headline instead of the pain.** "Congrats" is noise; the diagnosis under the bug reply is the play.

## ToS / sourcing vs sending
**Sourcing (reading and enriching):**
- Reading public posts, replies, and threads is fine and is the core of this channel.
- The X **API is paid and rate-limited**; programmatic search at any volume needs a paid tier and stays within rate limits. Manual reading and manual Lists are fine and are how we mostly run this.
- **No scraping at scale** against X ToS. Manual-assisted or sanctioned-API only.
- Enrich quietly off the public product link: stack (BuiltWith), traffic (SimilarWeb), funding (Crunchbase), cross-reference the founder's Reddit/LinkedIn to confirm budget band and reachability.

**Sending (DMs and public replies):**
- **Automated or mass DMing is against X ToS** and risks a lock/ban. Manual, invited, one-at-a-time DMs only.
- Prefer **invited** DMs (founder replied, asked, or opened inbox). Unsolicited pitch DMs are a reportable pattern.
- If the conversation later moves to email, the lead must carry `compliance { canEmail, requiresOptOut, region }` and follow GDPR / CAN-SPAM / CASL. Every send is **human-approved**; copy stays `draft` until approved.

## How it writes to state
- **New candidate → `state/leads.json`** with the envelope, the **exact triggering phrase/tweet** (this is what the Learning loop grades), `signals: [{ type: "complaint|hiring|funding", summary, sourceUrl (the tweet permalink), recencyDays }]`, `tier`, `budgetTier`, and `compliance { region, canEmail, requiresOptOut }`. Record DM-reachability (open / closed / follows-us) on the lead so the system knows whether Step 2 is even possible.
- **Phrase performance → `state/signal-dictionaries.json`** (under `dict-production-rebuild`, `platforms` including `twitter`): increment weight on reply/booked, decrement on ignored/tire-kicker. The Learning loop reweights X phrases separately from Reddit's, since X language differs.
- **Drafted reply or DM → `state/sequences.json`** / lead `messages` as `status: draft` until human-approved. Public replies are logged too, so we can see which diagnoses earned DMs.

## Priority
**High, run third.** Reddit and inbound run at the top (proven, owned); LinkedIn/Crunchbase feed the funding trigger; X is third in the rotation. It earns its slot because the founder pain is public and time-stamped, and because our own build-in-public presence compounds into standing that makes every later DM land. The cap on it is the half-closed DM surface and the paid/rate-limited API, so we weight it below Reddit but above cold email. Worked in parallel with warm intros, which still convert highest.
