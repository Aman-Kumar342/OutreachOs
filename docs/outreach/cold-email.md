# Cold Email

**Priority: Medium.** A precise, researched, one-to-one channel, not a volume channel. We never spray. Every email is fired by a real signal that already fired (their funding, their job ad, their broken launch, their own post), names the prospect's problem first, and makes exactly one ask. Done this way cold email is a quiet, deliverable, low-volume complement to Reddit and the LinkedIn trigger feeder. Done the other way it burns the sending domain and the brand. This doc treats deliverability as a first-class engineering problem, because if the mail lands in spam none of the copy matters.

## When to use
- The **lead-first** motion when the prospect is reachable by email but is not active in a place we can talk to them publicly (no useful Reddit/Twitter thread, LinkedIn locked down, no warm path).
- After a **trigger has already fired** elsewhere: LinkedIn/Crunchbase surfaced a fresh seed round, a job board surfaced a "founding engineer" or "contract developer" ad, a launch went out 3 to 6 months ago and is now visibly straining. Cold email is the **send** surface for triggers found on other **search** surfaces.
- When we can cite **one specific researched fact** about them. If the only thing we know is name + company, this channel is not available for that lead. Template-plus does not send.

Cold email is downstream of diagnosis, never upstream of it. We do not email to "see if there's interest." We email because we already read their situation and have an outcome to commit to.

## Deliverability foundation (do this before any list exists)
Cold email lives or dies on inbox placement. This is infrastructure, set up once, then protected.

**Separate sending domain.** Never send cold mail from the primary domain. Buy a lookalike (e.g. `get-<brand>.com`, `<brand>-studio.com`) and send only cold outreach from it. A spam complaint or blocklist hit then cannot poison the domain that runs client comms, invoices, and inbound. Point it at the real site with a redirect so it resolves to something real.

**Authentication, all three, verified:**
- **SPF**: TXT record authorizing the sending IPs/ESP. One record, no more than 10 DNS lookups.
- **DKIM**: cryptographic signature so receivers can verify the mail was not tampered with. Enable it in the ESP and publish the public key.
- **DMARC**: start at `p=none` with an `rua=` reporting address to watch alignment, then move to `p=quarantine` once SPF and DKIM pass cleanly. DMARC ties SPF/DKIM to the visible From domain; without it Gmail and Yahoo bulk-filter or reject.

Check all three with a mail-tester pass before the first real send. If any fail, fix before sending one message.

**Mailbox warmup.** A brand-new mailbox that sends 40 cold emails on day one looks exactly like a spammer. Warm the mailbox for **2 to 4 weeks** first: low automated send/reply volume that builds sender reputation, ramping gradually. Only after warmup does the mailbox carry real outreach.

**Low daily volume, human pace.** Cap each mailbox well below ESP/Gmail thresholds (think a few tens of sends per mailbox per day, not hundreds). Spread sends across business hours, not in one burst. Our model does not need volume. A handful of well-researched sends a day per mailbox is the whole point. If we need more, add mailboxes, not throughput per mailbox.

**Plain text, light footprint.** Send near-plain-text email. No image-heavy templates, no tracking-pixel arms race, minimal or zero links in the first touch (links and images are the strongest spam signals and the clearest "this is a campaign" tell). A short personal-looking email from a person, to a person, about their specific problem, is both the best deliverability and the best conversion. The medium reinforces the positioning.

**Protect the reputation continuously.** Monitor bounce rate (keep it low, verify before sending), watch complaint rate, watch DMARC reports, and pull any address that hard-bounces. One bad list dump can undo a month of warmup.

## List building (only after a real trigger fired)
The list is **not** a purchased database. It is built one lead at a time, each one already carrying a fired signal.

1. **Trigger first.** A signal surfaces on a search surface (LinkedIn/Crunchbase funding, a job ad, a launch now straining, a public post). No trigger, no list entry. This is the inverse of buying a list and inventing a reason.
2. **Qualify against ICP.** Funded (pre-seed/seed/Series A) or revenue-bearing early-stage startup whose MVP/prototype is breaking, has tech debt, or lost its builder. Check the 4-tier model (T1 local SMB, T2 mid-market SMB, T3 D2C, T4 enterprise) but anchor to the funded-startup production rebuild. Drop anti-signals (free, equity-only, side project, learning to code, cheapest, pre-product idea stage).
3. **Enrich.** Product URL → stack (BuiltWith), traffic (SimilarWeb), funding (Crunchbase), the founder's other profiles to confirm budget band and the right contact (usually founder/CTO at this stage). Enrichment confirms the diagnosis hypothesis; it does not replace it.
4. **Verify the email, last.** Run every address through real-time email verification (valid, deliverable, not a spam trap, not a catch-all you cannot trust) **immediately before** drafting. Verification is the gate between "found an address" and "allowed to send." Skip it and bounce rate climbs and reputation drops.
5. **Write the lead** to `state/leads.json` with the **triggering signal** (type, summary, sourceUrl, recencyDays), `tier`, `budgetTier`, the diagnosed problem, and `compliance { region, canEmail, requiresOptOut }`. If `canEmail` is false for the region/consent posture, the lead routes to a different channel instead.

Sourcing note: enrichment must follow each source platform's ToS (Crunchbase/LinkedIn need a sanctioned path, not scraping at scale). Sourcing rules and sending rules are different things and are checked separately (see Compliance).

## The signal-triggered email
One email, one job: name their problem, show we understand it, commit to an outcome, make a single small ask. Structure of a first touch:

1. **The hook: one specific researched fact.** The exact signal that fired. Their funding round, their job ad, their post, the part of their product that is visibly straining. This is the first line and it proves the email is for them and only them.
2. **The problem, in their terms.** What that fact implies about their situation right now, stated as their problem, not our service.
3. **The outcome we commit to.** Not "we build X." The result: it holds at their real traffic, they can ship again, the thing stops breaking.
4. **One ask.** A single, low-friction next step (a short reply, or a free read of where it breaks). Never two asks. Never "book a 30-min call AND check out our deck AND reply."
5. **Honest fit + real scarcity.** Who this is and is not for, and the genuine cap (we take a couple of new builds a month).
6. **Opt-out line + identity.** A working unsubscribe path, who we are, and a physical mailing address. Required, not optional (see Compliance).

### Subject-line approach
The subject is part deliverability, part honesty. Rules:
- **Specific and true to the body.** A misleading subject is both a spam trigger and illegal under CAN-SPAM. The subject must match what the email actually says.
- **Lowercase, short, human.** Looks like a person wrote it, not a campaign. 2 to 5 words.
- **Reference the fact, not the pitch.** Good: `your seed round + the rebuild`, `the founding-engineer gap`, `re: <product> after launch`. Avoid: `Transform Your Engineering`, `Quick Question`, `10x your shipping speed`, anything with emoji, anything in all caps.
- **No "Re:" fakery.** Do not fake a reply thread. It is a misleading-header violation and prospects notice.

## Sequence cadence
Low-volume, value-additive, short. Each touch adds something new. We do not "just bump." Default 4 touches over ~14 days, then stop.

| Day | Touch | What it adds (never "just checking in") |
| --- | --- | --- |
| 1 | First touch | The signal hook + the problem + outcome + one ask. The full diagnosis-led email below. |
| 3 | Add a specific insight | One concrete thing about *their* situation we did not say on day 1: a likely root cause, a pattern we have seen in their exact stack, a relevant proof point. New value, two to four sentences. |
| 7 | Offer the free read | Lead with the standing offer: send the repo or a 2-minute Loom of where it breaks and we will tell you what we would do, free, work together or not. Lowers the ask further. |
| 14 | Polite close | One line that names the door is open and we will stop here. No guilt, no "last chance." This both respects them and protects reputation (non-responders are not hammered). |

If they reply at any point, the sequence stops and a human takes the conversation. Every touch carries the opt-out line. If a lead opts out at any step, suppress immediately and permanently.

## Example emails (our voice, no em dashes)

**Example 1, fired by a fresh seed round + a visible product strain.**

> Subject: your seed round + the rebuild
>
> Hi Maya,
>
> Saw you closed the $2.1M seed for Loop three weeks ago, congrats. The reason I am writing: rounds at that stage usually come with a quiet problem, the prototype that got you here was built for a demo, not for the users the round is about to send at it. Right now that probably looks like things breaking when you add features and more time firefighting than building.
>
> That is the work we do. We diagnose the actual bottleneck, commit to the outcome (it holds at your real traffic and you can ship again), and build the production version of what you already proved.
>
> Straight on fit: good fit if you have raised and need this solid in weeks, not someday. Not a fit if you want the cheapest possible patch. We take a couple of new builds a month, so I am picky.
>
> One ask: want me to take a quick look at where it is straining and tell you what I would do? Free, whether or not we work together.
>
> Best,
> Krish, Betzy
> [physical mailing address] · If you would rather not hear from me, reply "stop" and I will remove you.

**Example 2, fired by a "founding engineer" / "contract developer" job ad.**

> Subject: the founding-engineer gap
>
> Hi Devansh,
>
> I saw Harbor is hiring a contract developer to "take over and stabilize the existing codebase." Reading between the lines, that usually means the person who built the first version is gone and you are now holding a system nobody fully understands, with pressure to keep shipping anyway.
>
> That specific situation is most of what we do: inherit a prototype, find what is actually load-bearing versus what just looks scary, and get you to a production system you can hand to a team and trust. The outcome we commit to is that you stop being blocked by code you did not write.
>
> Good fit if you are funded or have revenue and need this stable soon. Not a fit if this is a side project or the budget is "equity only." We only onboard two new builds at a time.
>
> Worth a quick reply to tell me where it hurts most? Or send a Loom and I will give you a read on it, free.
>
> Best,
> Krish, Betzy
> [physical mailing address] · Reply "stop" to opt out and I will not email again.

Note what both do: lead with the **specific fact**, name **their** problem in their words, commit to an **outcome** (not "we build MVPs"), make **one** ask, name fit honestly, use the **real** cap, and carry identity + a working opt-out. No em dashes, no links, no images, no second ask.

## What to avoid
- **Spray-and-pray.** A list of 5,000 and one template is the opposite of this channel. It torches deliverability and the brand and converts nobody in our ICP.
- **Template-plus.** Same body + a merged `{{first_name}}` and `{{company}}` is detected and blocked. If the email does not cite a specific researched fact, it does not send.
- **Multiple asks.** "Reply, and book a call, and see our deck." One ask only.
- **Heavy links and images.** Spam signals and campaign tells. First touch should have zero or one link at most.
- **"We build AI agents / MVPs / automations" openers.** Commodity positioning, leads with our tech instead of their problem, gets filtered and deleted.
- **Misleading subjects, fake "Re:", false urgency.** Spam triggers, illegal under CAN-SPAM, and the prospect clocks it.
- **Emailing without verification.** Bounces wreck reputation. Verify last, every time.
- **Hammering non-responders.** Stop at day 14. Suppress opt-outs instantly.
- **Faking scarcity or results.** Only the real 8-client / 2-onboarding cap and real case numbers.

## Compliance (sourcing vs sending are separate)

**Sourcing** (finding the address, enriching) follows each source platform's ToS. Crunchbase and LinkedIn enrichment require a sanctioned path (their API or manual-assisted), not scraping at scale. Email verification services must be reputable. Sourcing legality does not imply sending legality; the two are checked independently.

**Sending** follows the recipient's regional law. The validator blocks any send where the lead's `compliance` does not permit it. Posture by region:

- **United States: CAN-SPAM.** Cold B2B email is permitted *if*: (1) accurate, non-deceptive **From** and **subject**, (2) the message is identifiable as outreach, (3) a valid **physical postal address** is included, (4) a clear, working **opt-out** mechanism, (5) opt-outs honored promptly (within 10 business days) and permanently. No prior consent required, but all five are mandatory on every send.
- **Canada: CASL.** Strict. Generally requires **consent** (express or, in a narrow window, implied, e.g. an existing business relationship or a conspicuously published business address with no stated no-CEM wish, and the message must relate to their role). Must identify the sender and provide a working unsubscribe. When in doubt for a Canadian recipient, treat as **consent-required** and prefer a non-email channel unless implied consent clearly applies.
- **EU / UK: GDPR (+ PECR/ePrivacy).** Email is personal data; sending needs a lawful basis. For B2B cold mail the usual basis is **legitimate interest**, which requires a relevance/proportionality test (we are contacting a funded startup's founder about a problem their public signal shows they have, which is a genuine, role-relevant interest), plus easy opt-out, sender identification, and honoring objections. Some member states are stricter; corporate/role addresses are lower-risk than personal ones. Document the legitimate-interest reasoning per lead via the triggering signal.

**Every send is human-approved.** Each lead carries `compliance { canEmail, requiresOptOut, region }`. If `canEmail` is false, the validator blocks the send and the lead is routed elsewhere. `requiresOptOut` forces the opt-out line and suppression handling. Opt-outs are global and permanent across all mailboxes and sequences. The opt-out + physical address + honest identity in both examples above are the minimum legal footprint, present on every touch.

## How it writes to state
- **New candidate** → `state/leads.json` with the envelope: the **triggering signal** `[{ type: "funding|hiring|complaint|launch", summary, sourceUrl, recencyDays }]`, `tier`, `budgetTier`, the diagnosed problem statement, verified-email status, and `compliance { region, canEmail, requiresOptOut }`.
- **Drafted sequence** → `state/sequences.json` (and the lead's `messages`) as the 4-touch cadence, every touch `status: draft` until a human approves each send.
- **Phrase performance** → `state/signal-dictionaries.json`. The subject/hook phrases and the triggering signal phrases are graded by the Learning loop: increment on reply/booked, decrement on bounce/ignore/opt-out. Cold-email-specific phrases (funding-round hooks, job-ad hooks) get their own platform tag so the loop can reweight per channel.

### Cold-email signal phrases (build on the dictionary)
Used as the **trigger** the email is built around (sourced on other surfaces, sent here):
- Funding hooks: "just closed our seed / Series A" · "raised our seed and the codebase is a mess" · "need to rebuild before we scale"
- Hiring-gap hooks (from job ads): "founding engineer left" · "looking for a contract developer to stabilize" · "inherited a codebase nobody understands"
- Launch-strain hooks: "falling over post-launch" · "MVP is breaking under load" · "outgrew no-code / moving off Bubble"
- Anti-signals (never build a send around these): free, equity only, side project, learning to code, cheapest, pre-product idea stage.

## Priority
**Medium weight in our model.** Below Reddit (proven, owned, highest-intent, public signal) and below warm intros (highest convert). Cold email's value is **reach**: it lets a trigger found on LinkedIn/Crunchbase or a job board become an actual conversation when no public or warm path exists. Keep volume low, keep research high, keep deliverability protected, and let the Learning loop tell us which hooks earn replies. It is a scalpel for reaching diagnosed leads, not a megaphone.
