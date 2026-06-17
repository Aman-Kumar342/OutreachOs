# Live Communities (Slack & Discord)

**Priority: Medium.** Real-time founder Slacks and vertical Discords are a *standing* channel, not a *search* channel. There is no archive to mine and no DM you can safely cold-send. You earn the right to a conversation by being present and useful in `#help` when someone posts live pain, then move to an invited DM. Slow to start, high-trust once you are known, and one of the few places funded founders talk to each other unguarded.

## Why this channel is different from forums

Reddit and Indie Hackers leave a searchable trail. You can read a year-old thread, diagnose the problem, and arrive with a precise answer. Live communities do not work that way:

- **No durable post archive.** Intent surfaces in a flowing `#help` / `#ask` / `#general` channel and scrolls away in hours. If you are not present when someone posts "our app is melting under launch traffic," you miss it. You cannot search your way to it later.
- **Reputation is presence, not post karma.** On Reddit a single great comment can earn a DM from a stranger. Here, people invite you to DM because they have *seen you show up repeatedly* and be helpful. Standing is cumulative and social.
- **Cold DMs are often instantly bannable.** Most founder Slacks and serious Discords ban unsolicited pitch DMs on the first report. The member list is a trust asset the admins protect. A drive-by pitch gets you removed and burns the community for good.
- **The funded-founder concentration is high.** Accelerator Slacks (YC-adjacent, batch alumni groups), seed-fund portfolio Slacks, and operator Discords are full of exactly our ICP, in real time, talking about the production problems we fix.

Net: this is a **live-help to invited-DM** motion, not a search-and-message motion. Treat it like showing up to the same coworking space every day, not like sending mail.

## Role in our model

- **Standing surface, worked in parallel.** Not run in a daily search batch like Reddit. A human (or a low-frequency monitor) keeps an eye on a handful of `#help` channels and engages live when real ICP pain appears.
- **Feeds the lead-first motion at the diagnosis step.** A live `#help` exchange *is* the diagnosis: the founder describes the breakage in real time and you can ask follow-ups immediately. That is richer than any static post.
- **Compounds with inbound.** Being the person who reliably untangles production problems in a founder Slack is build-in-public by another name. It earns inbound DMs over months.

## How to find and pick the right communities

We are optimizing for **funded / revenue-bearing founder concentration** and **a live help channel where production pain actually surfaces.** Not generic "marketing Discords" or huge open servers where our ICP is a rounding error.

| Community type | Where it concentrates our ICP | What to look for |
| --- | --- | --- |
| Accelerator / batch alumni Slacks | YC alumni Slack, batch-specific Slacks, Techstars/On Deck cohort Slacks | Funded founders, `#engineering` / `#help` / `#ask-a-founder` channels, post-launch scaling threads |
| Seed-fund portfolio Slacks | Invite from a portfolio founder or a fund's platform team | Small, very high trust, founders who just raised and are building |
| Operator / eng-leadership Slacks | Rands Leadership, Lead Dev, fractional-CTO groups | "founding engineer left," "should we hire FT or contract," hiring-vs-build threads |
| Vertical founder Discords | fintech, devtools, AI-product, healthIT builder Discords | Domain-specific production constraints that match our case studies |
| No-code / low-code community servers | Bubble, Webflow, Make, Retool Discords | "outgrew Bubble," "hit a wall with no-code," ready-to-rebuild founders |
| Indie / bootstrapper Discords | smaller revenue-bearing builder servers | MVP to revenue, technical debt; lower budget band, qualify hard |

**Picking heuristic (in order):**
1. **Can our ICP afford us?** Funded or revenue-bearing concentration beats raw member count. A 300-person seed-fund Slack beats a 40,000-person open Discord.
2. **Is there a live help channel?** A `#help`, `#ask`, `#engineering`, or `#tech` channel where people post concrete breakage. No help channel means no intent to read.
3. **Are DMs gated?** Read the rules channel. If pitch DMs are bannable (most good ones), that is a feature: it means the room is high-trust and worth earning into.
4. **Is admission earned?** Invite-only or application-gated communities (accelerator alumni, fund portfolios) have the best concentration. Get in legitimately or via a warm intro, never by faking affiliation.

**How to get in honestly:** apply where there is an application (alumni status, portfolio membership, paid operator communities); ask a past client or network contact for an invite to their fund/accelerator Slack (this overlaps with the warm-intro channel); join open vertical Discords directly. Never claim a batch or portfolio you are not part of. It is checkable and it ends the relationship.

## How to build standing (the only thing that makes this channel work)

You cannot shortcut this. Standing is the asset; the DM is just the withdrawal.

1. **Show up on a cadence.** Skim your chosen `#help` channels a few times a week. Consistency is what people remember.
2. **Help live, with no ask attached.** When real production pain appears and it is in your wheelhouse, give a specific, useful answer in-channel. Free. No link, no pitch, no "DM me." Same bar as a great Reddit comment: demonstrate you understand the problem better than anyone else in the thread.
3. **Be narrow and deep.** You are the person who untangles "works in dev, dies under real traffic," prototype-to-production rebuilds, and "the founding engineer left and nobody understands the code." Owning a clear lane is what makes people tag you when that problem shows up.
4. **Let the room introduce you.** Over weeks, founders start to associate your name with production reliability. When one of them hits exactly that wall, *they* open the DM, or someone else tags you into it. That is the motion working.
5. **Use the designated self-promo channel sparingly.** Many servers have a `#i-made-this` / `#showcase` / `#wins` channel. Post a real build-in-public story with concrete numbers occasionally, never an ad. This keeps you visible without spending trust.

Honest accounting: this is a slow channel. Expect weeks of presence before a single qualified conversation. That is why its weight is Medium, not High.

## The live-help to invited-DM motion

**DM only when invited or clearly warranted.** Invited = they said "can you DM me," "can you help with this," replied asking for more, or someone tagged you in. Clearly warranted = your in-channel help is mid-flow and the next step genuinely needs a longer back-and-forth or a private repo link, and you ask first ("happy to go deeper, want me to DM you?"). Anything else is a cold DM and gets you reported.

Every message leads with **their problem and the outcome they want**, never "we build X." The tech is revealed after the problem is named.

### Example: live `#help` reply (in-channel, no pitch, no em dashes)

> The "fine in staging, falls over the second real traffic hits" pattern is almost always one of three things: synchronous work that should be on a queue, no connection pool so the DB runs out of connections, or N+1 queries that only bite at volume. Fast way to tell which: when it dies, is the database pegging CPU, or is the app server running out of memory? That narrows it to one of the three. If you paste the error and roughly what the request does, I can tell you which one you are looking at.

That reply earns standing whether or not it ever becomes a deal. It is also the diagnosis step happening in public.

### Example: invited DM (only after they ask you to take it private)

> Thanks for tagging me. From what you described in `#help` it sounds less like "rewrite the whole thing" and more like "harden the two or three things that actually break under load" so you can keep shipping features while it gets solid. That is the kind of work we do: diagnose the real bottleneck, commit to the outcome (it holds at your actual traffic), and build the production version.
>
> Straight answer on fit: we are a good fit if you have raised or have revenue and need this solid in weeks. Not a fit if you are pre-revenue and want the cheapest possible patch. We only take on a couple of new builds at a time, so I am picky about it.
>
> If it is useful, send me the repo or a quick Loom of where it breaks and I will tell you exactly what I would do, free, whether or not we end up working together.

Why this works: it diagnoses instead of pitching, frames the outcome in their words, disqualifies openly with good fit / not a fit, uses our real cap as genuine scarcity, and offers a free read before asking for anything.

### Example: warranted "want me to DM?" mid-thread

> This is getting into specifics I do not want to spam the channel with. If you want, I can DM you and we can look at the actual trace. No pitch, just want to see where it is breaking.

Asking permission turns a would-be cold DM into an invited one.

## Signal phrases to listen for (live, in `#help` / `#ask` channels)

There is no quoted search here. These are the **live triggers** to watch for in the flow and engage on. They build on `state/signal-dictionaries.json` (`dict-production-rebuild`, `platforms: ["communities"]`).

**Production-readiness / rebuild (our core):**
- "MVP is breaking under load" · "falling over post-launch" · "fine in staging, dies in prod" · "held together with duct tape"
- "raised our seed and the codebase is a mess" · "tech debt from our prototype" · "need to rebuild before we scale"
- "founding engineer left" · "lost our only developer" · "inherited a codebase nobody understands"
- "outgrew Bubble / Make / Retool" · "hit a wall with no-code" · "need to move off no-code"

**Outcome / problem-led (positioning fit):**
- "spending more time firefighting than building" · "can't ship without breaking something" · "this keeps falling over and I do not know why"
- "manual process is eating hours" · "drowning in support / ops"

**Buying-readiness:**
- "looking for a contractor to rebuild" · "considering an agency" · "should we hire FT or contract" · "just closed our seed / Series A" · "who do you recommend for"

**Anti-signals (skip / down-weight):** "free," "equity only," "side project," "learning to code," "cheapest," students, pre-product idea-stage with no funding. These pull tire-kickers and the live setting makes them costlier to disqualify politely.

Live-listening note: because intent scrolls past fast, weight **recency to minutes, not days.** A `#help` post is hottest in the first hour while the founder is still in the problem. Engage then or not at all.

## What to avoid

- **Cold pitch DMs.** The single fastest way to get reported and banned. DM only when invited or after you have asked permission in-thread.
- **Drive-by pitching in `#help`.** Answering a question with "we can build that for you, DM me" reads as harvesting and gets muted by admins.
- **Link-dropping.** Pasting your site or a case study into a help reply where it was not asked for. Lead with the answer; share a link only if they ask.
- **Joining only to extract.** Lurking the help channel purely to find leads, never contributing, is obvious and gets you nothing. Presence has to be real.
- **Copy-pasting the same reply across servers.** Detectable and bannable, same as on Reddit. Each reply is specific to that person's stated problem.
- **Faking affiliation to get in.** Claiming a batch, fund, or alumni status you do not have. Checkable, and it ends the relationship and poisons any warm intro.
- **"I build AI agents / MVPs" openers.** Commodity positioning, filtered. Lead with the problem.
- **Volume.** This is a low-volume, high-trust channel. Mass DMs against the whole member list will get you removed instantly.

## ToS, per-server rules, and DM etiquette

Separate **sourcing** (reading and engaging) from **sending** (DMing).

**Sourcing (reading / participating):**
- Reading public channels and helping in `#help` is the intended use and is fine.
- **Per-server rules override everything.** Read the `#rules` / `#welcome` channel of each community before engaging. Self-promo policy, DM policy, and channel etiquette vary per server; the admins set the law here, not the platform.
- **No scraping member lists.** Both Slack and Discord ToS prohibit scraping members or messages at scale, and admins treat it as a trust violation. Manual, human participation only. Do not export the directory to build a lead list.

**Sending (DMing):**
- **DM only when invited or after asking permission in-thread.** Unsolicited pitch DMs violate most server rules and are reportable on first offense.
- If a DM conversation moves toward email or a contract, the lead carries `compliance { canEmail, requiresOptOut, region }` and the same GDPR / CAN-SPAM / CASL rules apply to any later email. Confirm consent before moving off-platform.
- **Every send is human-approved.** Drafts stay `draft` until a person approves them. No automated DMing, ever, on either platform.

## How a live conversation becomes a lead (state wiring)

A live `#help` exchange is informal, so capturing it into state is a deliberate step:

- **New candidate → `state/leads.json`** when a live conversation clears the ICP bar. Record the **triggering signal** as `signals: [{ type: "complaint|hiring|funding", summary, sourceUrl, recencyDays }]` where `sourceUrl` is the message permalink (Slack/Discord both provide one) and `summary` is the founder's own words from the channel. Include `tier`, `budgetTier`, and `compliance { region, canEmail, requiresOptOut }`. Because there is no searchable archive, **paste the quoted live phrase into the lead at capture time** or it is lost.
- **Phrase performance → `state/signal-dictionaries.json`** (`dict-production-rebuild`, `communities` platform): increment the matched phrase weight on a reply / booked conversation, decrement on ignored / tire-kicker. The Learning loop (`delivery-learning`) reweights from this. Live channels feed the same phrase dictionary as Reddit, so a phrase that converts here strengthens it everywhere.
- **Drafted invited DM → `state/sequences.json`** (or the lead's `messages`) as `status: draft` until human-approved.
- **Diagnosis carries over.** The in-channel problem statement and the outcome we would commit to are written onto the lead so `outreach-sales` can compose the invited DM from the matched signal + diagnosed problem + closest proof.

## Priority

**Medium weight, run in parallel, not in the daily search batch.** It produces fewer leads than Reddit and they take weeks of presence to earn, but the funded-founder concentration is high and the trust is deep once established. Best worked as a standing background activity alongside the proven top-of-funnel channels (Reddit + inbound), and it pairs naturally with warm intros (the way into the best invite-only Slacks is usually a person, not an application). Weight it up only for a specific vertical Discord that maps tightly to one of our case studies.
