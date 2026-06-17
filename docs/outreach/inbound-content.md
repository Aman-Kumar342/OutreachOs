# Inbound / Build-in-Public

**Priority: High, compounding.** This is the only channel that works while you sleep and gets *cheaper* per lead over time. Every other doc in this folder is a motion you run; this one is an asset you build. The goal is not to reach prospects. It is to make the right prospects arrive already convinced we understand their problem, so the first message we exchange is "how soon can you start," not "what do you do."

## Role: pull, not push

Outbound spends attention to find pain. Inbound *publishes proof of competence at the exact pain* and lets the people who have that pain find us. For an outcome-led, diagnosis-first studio this is the highest-leverage shape: the same teardown that earns a Reddit comment's worth of trust can be read by a thousand founders, and the ones whose MVP is currently on fire will self-select into our inbox.

It compounds three ways:
- **Standing.** A Reddit account or X handle that has posted ten genuinely useful architecture threads can comment in any thread without being flagged as a vendor. Inbound *feeds* the outbound channels by giving them an account worth replying to.
- **Search.** A blog post titled around "why your Bubble app stalls at 5k users" ranks and gets found by the person typing that into Google at 2am.
- **Proof library.** Every quantified before/after case story we publish is reused verbatim in cold email, warm intros, and the sales conversation. Write once, cite everywhere.

We are a 2-person studio. We cannot out-publish a content team. We win on *specificity and truth*: real systems we actually fixed, real numbers, real failures we owned. That is the thing a content farm cannot fake and a competitor selling "a chatbot for $300" cannot produce.

## What we publish (the four formats)

Everything we publish must contain a **problem a funded founder recognizes as theirs**. If a post has no problem in it, it is vanity and it does not ship. The four repeatable formats, in priority order:

### 1. Rebuild teardown
The core asset. Take a real production-readiness failure (anonymized or with permission) and walk the diagnosis: what broke, why it broke under load and not in dev, what we changed, what it cost in time, what it holds now. This is the written form of our actual offer. It demonstrates diagnosis, not just delivery.

> Structure: the symptom they'd recognize → the wrong guess everyone makes → the real bottleneck → the fix → the before/after number. Lead with the symptom, reveal the tech last.

### 2. "We fixed X under load" architecture thread
Shorter, punchier, platform-native (X thread, Reddit text post). One specific failure mode, one fix, one mechanism. "App died at 5k concurrent. It was synchronous email sends blocking the request thread. Moved them to a queue. Here is the trace before and after." Teaches a real mechanism so the reader trusts our hands.

### 3. Honest failure story
The trust accelerator. A rebuild we got wrong, a call that cost us a week, an estimate we blew. Founders have been burned by agencies who never admit fault; an honest postmortem reads as competence and integrity at once. This is the post that makes a stranger DM us. Never fake one, and never use a client's failure to make ourselves look good.

### 4. Quantified before/after case story
The closer asset. One client (with permission), the problem in their words, what we committed to, the measured result. "Checkout timed out for 1 in 5 users at peak. We committed to: holds at 3x current peak. After: zero timeouts at 4x peak, shipped in 5 weeks." These double as the proof we paste into every other channel.

**Rule across all four:** plain language, no em dashes, no "10x", no "revolutionary/seamless/transformation", no "guaranteed". Specificity does the persuading. A real number beats every adjective.

## Where to publish, and how each feeds the others

Inbound is a *system of surfaces*, not a list of accounts. One piece of work gets atomized and routed so each platform does what it is good at, and each one points back to the others.

| Surface | What it is good at | What we post | Feeds |
| --- | --- | --- | --- |
| **Blog (simple, owned)** | the canonical long form, SEO, the link everything points to | full rebuild teardowns, full case stories | everything links here; this is the home base |
| **Reddit** | reach into our exact ICP subs, high standing if non-promo | teardowns reframed as a useful answer, posted in designated build-in-public / feedback threads | the build-in-public post that keeps our account earning standing for the [reddit.md](reddit.md) outbound motion |
| **Twitter / X** | builder audience, threads, launch-day reach, quote-ability | "we fixed X under load" threads, failure-story threads, before/after one-liners | drives DMs; warms founders we later reply to per [twitter-x.md](twitter-x.md) |
| **LinkedIn** | funded-founder + operator audience, credibility for the buyer | case stories framed for the non-technical buyer, "what we learned scaling X" | trust for the funding-trigger leads sourced via [linkedin.md](linkedin.md) |
| **Hacker News** | technically literate, brutal, high-value if it lands | the single best teardown as a Show HN or a genuinely novel postmortem | one front-page hit = months of qualified inbound; rare, high-variance |

**The atomization flow (write once):**
```
Real rebuild we shipped
   → full TEARDOWN on the blog (canonical)
      → X thread: the one mechanism, links to blog
      → Reddit: reframed as an answer in a build-in-public/promo thread, links to blog
      → LinkedIn: buyer-framed case story, links to blog
      → (if exceptional) Hacker News: the postmortem, links to blog
   → the before/after number becomes a reusable proof line in cold-email, warm-intro, sales
```
Every off-blog post links home. The blog link is where a reader becomes a captured lead.

## Cadence (realistic for two people)

Compounding needs consistency more than volume. The sustainable rhythm:
- **1 canonical piece per 2 weeks** (a teardown or a case story on the blog). This is the real work.
- **2 to 3 atomized posts per week** to X / Reddit / LinkedIn, drawn from that canonical piece plus in-the-moment "we fixed X today" threads.
- **HN: opportunistic only.** Submit when a teardown is genuinely strong. Do not force it; a weak HN post burns the account.
- **One honest failure story per month minimum.** These convert hardest, so do not let them get crowded out by polish.

Batch the work: when we finish a rebuild, harvest the teardown, the thread, the case-story numbers, and the proof line in one sitting while the details are fresh. Delivery is the content pipeline.

## The soft CTA

Inbound earns the right to a quiet ask. The CTA is never a button that says "hire us." It is a line at the end that names who we are for, uses our real cap as scarcity, and offers a free read. Same good-fit / not-a-fit honesty as every other channel.

Standing CTA block (drop at the foot of a teardown or case story):

> We are a 2-person studio that does exactly this: diagnose the real bottleneck, commit to the outcome, build the production version. We take 8 clients at a time and onboard 2 at once, so we are picky. Good fit if you have raised or have revenue and need your product solid in weeks. Not a fit if you are pre-revenue and want the cheapest patch. If your MVP is doing the thing in this post right now, send me a Loom of where it breaks and I will tell you what I would do, free, whether or not we work together.

The free-read offer is the engine: it converts a reader into a conversation without a pitch, and the conversation is where diagnosis sells.

## Two example post openers (in voice)

**X / Reddit "we fixed X under load" opener:**
> A seed-stage app we picked up was timing out for about 1 in 5 users at peak and nobody could see why. It ran fine in dev. The founder thought they needed a bigger database. They did not. Here is what was actually happening, and the one change that fixed it.

**Honest failure-story opener:**
> We blew a rebuild estimate by two weeks last quarter and it was our fault, not the client's. We assumed the data was clean because the demo looked clean. It was not. Here is exactly where we went wrong, what it cost, and the diagnosis step we now never skip.

Both lead with a problem and a symptom a funded founder recognizes. Neither says "we build X." The competence is shown, not claimed, and the offer is only named at the end if at all.

## Inbound signal phrases (what a real inbound reply looks like)

Inbound flips the dictionary: instead of phrases we *search for*, these are phrases that **arrive in our DMs/inbox** and mark a reply as a hot lead worth routing fast. Capture the exact phrase; it grades the content that produced it.

**Hot inbound (route immediately):**
- "we are having exactly this problem right now" · "this is us" · "how soon could you look at ours"
- "we raised and the codebase is a mess, can you help" · "our MVP is falling over and we saw your post"
- "founding engineer just left, are you taking clients" · "what would this cost for our app"

**Warm inbound (capture, nurture):**
- "saved this for when we scale" · "we are not there yet but" · "do you write more of these"
- "can you review our architecture" (qualify budget before committing time)

**Anti-signal inbound (down-weight, do not chase):** "can you do this for equity", "I am learning to code and", "looking for the cheapest", "free", students, pre-product idea-stage with no funding. Same anti-signals as outbound; an inbound reply is not automatically a fit.

These feed `state/signal-dictionaries.json` from the inbound side: a teardown that repeatedly pulls "this is us, how soon" replies gets its topic weighted up; a post that only pulls tire-kickers gets weighted down.

## How an inbound reply gets captured and routed

The whole point of inbound is that capture must be frictionless and fast, because an inbound reply is the highest-intent lead we get (they came to us about a live fire).

1. **Capture.** Every CTA path lands somewhere we monitor: a reply to the post, a DM, or a short form on the blog ("paste where it breaks"). The blog form and DM are preferred because they carry contact + consent.
2. **Create the lead** in `state/leads.json` with `source: "inbound"`, the **content piece that produced it** (`sourcePost` / URL), and the **exact inbound phrase** they used (this is what the Learning loop grades). Mark `signals: [{ type: "inbound", summary, sourceUrl, recencyDays: 0 }]`.
3. **Set compliance from how they arrived.** A blog form with an email and a submitted message is inbound consent: `compliance { canEmail: true, requiresOptOut: true, region }`. A public reply or DM is *not* email consent; set `canEmail: false` until they give an address in-thread. Region drives GDPR/CASL handling. Every reply we send is still **human-approved**.
4. **Qualify in 60 seconds** before replying: real founder? funded or revenue-bearing? live product URL? problem matches an outcome we deliver? Inbound does not skip qualification; it just front-loads intent.
5. **Route.** Hot inbound (live fire, fundable) goes straight to a human-approved diagnostic reply offering the free read. Warm inbound goes to nurture (more content, no pitch). Anti-signal gets a polite not-a-fit.
6. **Draft, do not send.** The diagnostic reply lives in `state/sequences.json` as `status: draft` until a human approves it, same as every channel.

## Sourcing vs sending compliance

These are different and both apply.

**Sourcing (publishing).** Posting our own original content is allowed on every surface; the constraint is each platform's *self-promo* norms, not its reading rules. Reddit: respect the 90/10 rule and post promotional build-in-public stories only in designated threads (see [reddit.md](reddit.md)). HN: self-promo is tolerated only if the content is genuinely valuable; thin promotion gets flagged. X / LinkedIn: native, no issue. Never repost a client's system, data, or name without written permission; anonymize teardowns by default.

**Sending (replying to inbound).** A reply to an inbound contact still follows the rules: DMs follow each platform's DM policy; any move to email requires that the lead actually gave us an address and consent, after which CAN-SPAM / GDPR / CASL apply (`requiresOptOut: true`, honor it). Inbound consent is not a blanket licence to add them to a list. Every send is human-approved and the validator blocks ineligible sends.

## What to avoid

- **Overt selling.** A post that is an ad with a thin lesson on top gets ignored on X and flagged on Reddit/HN. The lesson is the product; the CTA is a footnote.
- **Vanity content with no problem in it.** "10 lessons from building startups", milestone-bragging, follower-count posts. If no funded founder reads it and thinks "that is my problem," cut it.
- **Banned vocabulary.** No em dashes in any copy. No "10x", "guaranteed ROI", "seamless", "revolutionary", "transformation". These read as marketing and erase the credibility the post was built to earn.
- **Faking it.** Fake failure stories, invented before/after numbers, or scarcity beyond our real 8-client / 2-onboarding cap. One discovered fabrication ends the channel's trust permanently.
- **Publishing client specifics without permission.** Anonymize by default; get written sign-off for named case stories.
- **"We build AI agents / MVPs" framing.** Commodity, filtered, and it inverts our position. Lead with the problem and the outcome; the tech is the *how*, revealed last.
- **Chasing reach over fit.** A viral post that pulls 500 tire-kickers is worse than a quiet teardown that pulls 3 funded founders with live fires.

## How it writes to state

- **Leads:** every inbound contact → `state/leads.json` with `source: "inbound"`, `sourcePost` (the piece that pulled them), the **exact inbound phrase**, `signals: [{ type: "inbound", summary, sourceUrl, recencyDays }]`, `tier`, `budgetTier`, and `compliance { canEmail, requiresOptOut, region }` set from *how they arrived*.
- **Sequences:** the human-approved diagnostic reply → `state/sequences.json` as `status: draft` until approved.
- **Signal dictionaries:** inbound grades content, not search phrases. `state/signal-dictionaries.json` gets a feedback signal per piece: a teardown topic that repeatedly pulls hot inbound ("this is us, how soon") gets its topic/phrase weight increased; one that pulls only anti-signal replies gets decreased. The Learning loop (`delivery-learning`) reweights so we publish more of what converts funded founders and less of what pulls tire-kickers.
- **Source weight:** inbound is a distinct `source` in `source-weights.json`; the Learning loop tracks its cost-per-qualified-lead, which should *fall* over time as the back catalogue keeps pulling.

## Priority

**High, and weight it as compounding.** It will not produce a lead this afternoon the way a Reddit search will, so it ranks below Reddit and warm intros for *immediate* pipeline. But it is the only channel whose output grows while we do nothing, and it is the engine that keeps the Reddit/X/LinkedIn accounts worth listening to. Run it in parallel with the outbound motions, batch the content off real delivery work, and protect the every-2-weeks canonical cadence above all else. The proof we publish here is reused in every other channel, so a dollar of effort here pays out across the whole system.
