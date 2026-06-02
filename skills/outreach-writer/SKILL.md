---
name: outreach-writer
description: Compose style-compliant outreach for the matched channel and buyer tier. Pulls the lead's triggering signal, diagnosed problem, matched ProofCase, and the real onboarding-queue scarcity, then drafts every touch as status draft behind a human approval gate. Use when turning a qualified lead plus matched offer into a sendable message, sequence, or invited DM.
---

# Outreach Writer

Turn a qualified lead and its matched offer into outreach that leads with the prospect's problem and the outcome they want, cites a specific researched fact, and routes through a human approval gate before any send.

This skill writes copy. It does not source leads (that is lead-intelligence) and it does not run sales after a reply (that is outreach-sales / sales-coach). Its one job: produce the draft for the matched channel and tier, grounded in real evidence, in the studio voice.

## Read first (governs every message)

- `docs/outreach/README.md` for the positioning and the rules that apply to every channel.
- `docs/outreach/<channel>.md` for the matched channel's motion (the per-channel motion is not optional, each channel has its own).
- `docs/outreach/icp-and-tiers.md` and `state/tiers.json` for the tier source of truth.
- `state/leads.json` for the lead, its `signals`, `matchedOffer`, `buyerTier`, `compliance`, and diagnosed problem.
- `state/offers.json` for the matched offer, `targetBuyerTiers`, and `productizationLevel`.
- `state/proof-library.json` for the closest ProofCase to cite.
- `state/system-state.json` for the real `capacity` (onboarding queue depth) and `approvalPolicy`.

## Inputs (what a draft needs before you write)

A lead is writable only when all of these are present:

- A matched offer (`lead.matchedOffer` resolves to an offer whose `targetBuyerTiers` include `lead.buyerTier`).
- At least one `signal` carrying a specific researched fact (their post, funding, job ad, launch, stated pain).
- A diagnosed one-line problem statement (their problem, in their words).
- `compliance` that permits the matched channel (for email, `canEmail` true for the region).
- The closest ProofCase from the proof library (match on vertical first, then tier, then pain).

If any input is missing, do not invent it. Return the lead to lead-intelligence for enrichment or route it to a channel its compliance allows. A message with only name plus company is template-plus and does not send.

## Invariants (non-negotiable, apply to every message)

- **No em dashes anywhere.** Use periods, colons, or commas.
- **No "10x", no "guaranteed", no "guaranteed ROI".** No "revolutionary", "seamless", "transformation".
- **Lead with their problem and the outcome they want, in their words.** Never open with "I build AI agents / MVPs / automations." The tech is how, revealed after the problem is named.
- **Good fit / not a fit.** Name who this is for and who it is not for. Selection reads as confidence, not desperation.
- **Genuine scarcity only,** pulled from the live onboarding queue (see below). Never fake a cap.
- **Cite one specific researched fact** from the lead's `signals`. No template-plus. If you cannot cite a real fact, the message does not send.
- **One ask per first touch.** A short reply, or a free read of where it breaks. Never stack asks.
- **Plain, specific, short.** Reference their exact situation, not a persona.

## Scarcity, computed from live state (never hardcoded)

Pull scarcity from `state/system-state.json` `capacity`, do not assert a number from memory:

- `maxActiveClients` (hard ceiling, currently 8) and `activeClients`.
- `onboardingSlotsPerMonth` and `usedOnboardingSlotsThisMonth`.

Express it honestly. If `onboardingSlotsPerMonth` is 2 and `usedOnboardingSlotsThisMonth` is 1, the truthful line is "we take a couple of new builds a month and one slot this month is already spoken for." If both slots are used, say onboarding is full and you are talking for next month. The cap is real, so it is allowed to be specific. If the numbers change, the copy changes.

## Proof selection (cite, do not overclaim)

Choose one ProofCase from `state/proof-library.json` by closeness to the lead:

1. Same `vertical` as the lead's industry.
2. Then same `tier` as `lead.buyerTier`.
3. Then closest `pain`.

Cite its `quantifiedResult` as a single concrete data point (for example "60% reduction in review time"), attributed honestly. Respect the proof case `status`: a case at `status: draft` or `needs-approval`, or any named client, is a Public Claim and routes through the `publicClaims` approval gate before it can appear in a sent message. Use anonymized framing ("a regional underwriter") until the claim is approved. Never inflate a number and never cite a result the proof library does not contain.

## Per-channel motion (match the channel, then write)

Each channel has its own motion in `docs/outreach/`. Match the lead to the channel it was sourced on or is reachable on, then follow that file. Summary of where each fits:

| Channel | Doc | Motion shape | Notes |
| --- | --- | --- | --- |
| Reddit | `reddit.md` | Public value comment first, invited DM second (90/10) | Highest weight. DM only when invited or clearly warranted. |
| Twitter / X | `twitter-x.md` | Public reply that out-diagnoses the thread, then earned DM | Standing account makes the DM land. |
| LinkedIn | `linkedin.md` | Trigger feeder. Detect change-event, cross-reference to where they talk | Low-volume, high-care connection note when LinkedIn is the surface. |
| Cold email | `cold-email.md` | Signal-triggered one-to-one, 4 touches over ~14 days | Plain text, zero or one link, opt-out plus physical address on every touch. |
| Communities (async) | `communities.md` | Useful in public for weeks, then invited DM | Build-in-public story with real numbers. |
| Communities (live) | `discord-slack.md` | Present and helpful in `#help`, then invited DM | No cold pitch DMs. |
| Warm intro | `warm-intro.md` | Pre-trusted intro, skip the credibility step, go to diagnosis | Highest convert. No signal dictionary. |
| Launch window | `launch-window.md` | Log the launch, re-engage 3 to 6 months later | Signal is a date, not a phrase. |
| Loom / prototype audit | `loom-prototype-audit.md` | Channel-agnostic asset attached to a Hot lead | Highest reply-rate lever, used selectively. |

### Tier shapes the depth, not the voice

From `state/tiers.json`, match `lead.buyerTier`:

- **T1 local owner-operator:** one named workflow, plain language, the Loom demo is the proof. Shortest cycle.
- **T2 mid-market SMB:** current-cost baseline, quantified hours or cost saved, a vertical case study. The workhorse.
- **T3 D2C / scaling SaaS:** velocity and outcome framing, a working prototype, a D2C or rebuild case study.
- **T4 enterprise:** problem then scope then architecture then security posture, named references. Slowest, most formal, warm intro preferred.

## First-touch structure (the diagnosis-led message)

1. **Hook:** the one specific researched fact from `signals`. First line. Proves the message is for them only.
2. **The problem, in their terms.** What that fact implies about their situation right now, stated as their problem, not our service.
3. **The outcome we commit to.** The result (it holds at their real traffic, they can ship again, the thing stops breaking), not "we build X".
4. **One ask.** A short reply, or a free read of where it breaks.
5. **Honest fit plus real scarcity.** Who this is and is not for, and the live cap from `capacity`.
6. **Identity plus opt-out where the channel requires it** (email always: working unsubscribe plus physical mailing address, per `compliance.requiresOptOut`).

## Approval gate (every send is human-approved)

The system drafts, a human approves. Per `approvalPolicy.outreachSend = human_required`:

1. Write every touch as `status: draft` (never `live` or `sent`).
2. Create one approval record in `state/approvals.json` with `kind: "Outreach"` for the send.
3. If a not-yet-approved proof claim or any named client is cited, that is a separate `kind: "Public Claim"` approval (`approvalPolicy.publicClaims`).
4. Pricing belongs to sales-coach, not here. Do not put a price in first-touch outreach. If a number is unavoidable, it routes through `kind: "Pricing"`.

## How it writes to state

**Drafted message or sequence** to `state/sequences.json` (and the lead's `messages` where present), each touch `status: draft`:

```json
{
  "id": "sq-...",
  "leadId": "ld-...",
  "channel": "Reddit | Twitter | LinkedIn | Email | Community | Warm intro",
  "tier": "T1 | T2 | T3 | T4",
  "matchedOffer": "Claims Automation",
  "citedSignal": "Raised $12M Series B",
  "citedProofId": "proof-arcadia-claims",
  "scarcityLine": "we take a couple of new builds a month, one slot this month is spoken for",
  "steps": [
    { "n": 1, "day": 1, "subject": "your series b + the claims backlog", "body": "...", "status": "draft", "hasOptOut": true },
    { "n": 2, "day": 3, "body": "...", "status": "draft", "hasOptOut": true }
  ],
  "status": "Draft",
  "statusVariant": "muted",
  "needsHumanApproval": true,
  "sourceAgent": "outreach-writer",
  "createdAt": "<iso>",
  "updatedAt": "<iso>"
}
```

**Approval request** to `state/approvals.json`:

```json
{
  "id": "ap-...",
  "kind": "Outreach",
  "title": "Northwind Insurance: Series B claims sequence",
  "detail": "T2 Email, 4 touches. Cites Series B signal + anonymized 60% review-time proof.",
  "requestedBy": "outreach-writer",
  "requestedAt": "<iso>",
  "status": "pending",
  "needsHumanApproval": true,
  "createdAt": "<iso>",
  "updatedAt": "<iso>"
}
```

**Phrase performance** to `state/signal-dictionaries.json`: tag the hook and subject phrases with the channel so the Learning loop can reweight per channel. Increment on reply or booked, decrement on bounce, ignore, or opt-out.

## Worked example (T2 insurance, cold email first touch)

Lead `ld-northwind`: signal "Raised $12M Series B", matched offer Claims Automation, ProofCase `proof-arcadia-claims` (same vertical and tier), capacity shows one onboarding slot left this month.

> Subject: your series b and the claims backlog
>
> Hi Dana,
>
> Saw Northwind closed the $12M Series B, congrats. The reason I am writing: a raise at that stage usually means claims volume is about to climb faster than the team reviewing it, and manual review is the first thing that buckles. From the hiring you are doing it looks like you are already feeling it.
>
> That is the work we do. We baseline what review actually costs you today, commit to the outcome (reviewers stop drowning and review time drops), and build the production system that gets there with a human checkpoint, not a black box. For a regional underwriter with the same problem that meant about a 60% cut in review time.
>
> Straight on fit: good fit if you have the volume and want this solid in weeks. Not a fit if you want the cheapest possible patch. We take a couple of new builds a month and one slot this month is already spoken for, so I am picky.
>
> One ask: want me to read where your intake bottlenecks and tell you what I would do? Free, whether or not we work together.
>
> Best,
> Krish, Betzy
> [physical mailing address] · Reply "stop" and I will remove you.

What it does: leads with the specific fact, names their problem in their words, commits to an outcome, cites one honest anonymized proof number, makes one ask, frames fit, uses the real cap from state, carries identity plus opt-out. No em dashes, no "10x", no "guaranteed", no second ask.
