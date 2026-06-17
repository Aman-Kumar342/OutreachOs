# Loom / Working-Prototype Audit

**Priority: Highest reply-rate lever, used selectively.** This is not a platform. It is an *asset* you attach to a Hot lead to supercharge whatever channel you found them in. A 2-minute Loom that diagnoses their actual problem, or a tiny working fix of the exact thing breaking, is the single biggest move on reply rate we have. It is also the most expensive thing we make per lead, so it only fires after a real signal and a real diagnosis. Never spray it.

## Role in the system

Every other doc in this folder is a *search and diagnosis* surface (Reddit, Twitter, LinkedIn, cold email). They find people in real pain and let you read intent. This doc is what you do *after* you have found the right person and diagnosed their problem, when the lead is Hot and worth a personal investment of 30 to 60 minutes.

The asset is channel-agnostic. You found them on Reddit, you deliver it in the earned DM. You found them via a funding trigger on LinkedIn, you deliver it in the connection note or the email. You got a warm intro, the intro lands and the asset is the first thing they see. Same asset, different envelope.

Think of it as the proof that we do the thing the positioning claims: we understand the problem, commit to the outcome, and build the production system. A generic pitch says that. A Loom that points at *their* failing endpoint and explains why it falls over *demonstrates* it before they have paid a cent.

## The two forms of the asset

There are exactly two, and which one you make depends on how much public evidence you have.

**Form A: the diagnosis Loom (2 minutes).**
A short screen recording where you walk through their live product or public evidence and name the real problem out loud. You are not selling. You are showing that you already understand what is breaking better than the last three people who messaged them. Use this when you have public evidence (a live URL, a slow page, a visible error, a posted repo, a thread describing the failure) but not enough access to actually build a fix.

**Form B: the working prototype / fix.**
A tiny, real, running piece of the thing that is breaking, fixed. Not a mockup. Not a slide. A deployed page that loads in 200ms where theirs loads in 4 seconds. A small repo that handles the N+1 query they described. A working version of the one flow they said was held together with duct tape. Use this when the broken thing is *public and reproducible* and you can rebuild a slice of it in under an hour. This converts harder than anything else we do, because it removes all doubt about whether we can deliver.

When in doubt, Form A. Form B is reserved for the Hottest leads where the problem is small, public, and reproducible, and where the budget band clearly justifies an hour of build.

## When to invest it (the gate)

This is the whole discipline. The asset is wasted if it fires before you have earned the right to make it. Require all of these before you build:

1. **A real triggering signal exists on the lead.** Not "they might have this problem." They *posted* the problem, *raised* a round, *lost* an engineer, or *launched* something that is now visibly straining. The signal is already in `state/leads.json`.
2. **The lead qualifies as ICP and is reachable.** Funded (pre-seed / seed / Series A) or revenue-bearing, with a live product and a budget band that justifies the build. A T1 local SMB or an equity-only side project does not earn an hour of build time.
3. **You have done the diagnosis.** You can write the one-line problem statement and the outcome you would commit to, from public evidence, before recording. If you cannot, you are not ready to make the asset, you are ready to ask a question.
4. **The lead is Hot, not Warm.** Warm leads get a normal problem-led message first. You spend the asset when a lead is close and the asset is what tips them.

If any of those is missing, do not make the asset. Send the normal diagnosis-first message and let it earn the upgrade. The asset is a finishing move, not an opener.

A useful rule of thumb on cost: we have an 8-client / 2-onboarding cap. We are not running a volume motion. Making 3 to 5 excellent assets a week for genuinely Hot leads beats 40 generic Looms, every time.

## How to make it fast (so the cost stays sane)

The asset only works if it is cheap enough to make often for the right leads. Target 30 minutes for Form A, under 60 for Form B.

**Diagnosis Loom (Form A) script.** Keep it under 2 minutes. Structure:
- **0:00 to 0:15, name them and the evidence.** "Hi Priya, I saw your thread about the dashboard timing out after the seed announcement. I pulled up app.yourproduct.com to see what is actually happening." Specific, real, immediately about them.
- **0:15 to 1:15, show the problem on screen.** Open dev tools, the network tab, the slow page, the public error. Point at the actual thing. "Here is the list view taking 4.2 seconds. Watch the network tab, it is firing one request per row, so the more customers you add the worse this gets. That is the classic N+1, and it is why it got worse right after you grew."
- **1:15 to 1:50, name the outcome, not the tech.** "The fix is not a rewrite. It is three queries and a cache, and this page loads under 400ms at your real data volume. That holds as you keep adding customers." Outcome first. The tech is the evidence, not the pitch.
- **1:50 to 2:00, value-first close.** "I made this for you whether or not we ever work together. If it is useful, reply and I will tell you exactly what I would change."

**Working fix (Form B).** Build the smallest honest slice that proves the outcome. Show the before and after side by side. Deploy it somewhere they can click it themselves (a throwaway Vercel/Render URL). Record a 90-second walkthrough of *their* problem next to *your* working version. Do not over-build. One flow, working, beats ten flows, mocked.

**Reusable scaffolding (so each asset is fast, never generic).** Keep a private kit: a clean repo skeleton, a deploy target, a Loom intro/outro rhythm you know cold. The *scaffolding* is reused; the *content* is always specific to one lead's one problem. Reusing the diagnosis is the forbidden "template-plus" move. Reusing your toolchain is just being fast.

## How to deliver it (value-first, through their channel)

The asset rides whatever channel found the lead. The constant: you give it before you ask for anything, and you frame it as a gift that stands whether or not they hire you.

- **Reddit (earned DM):** only after a public value comment has earned the reply. "Made you a quick Loom of what I think is actually breaking, link below. No ask, it is yours either way."
- **LinkedIn (trigger feeder):** the funding or "founding engineer left" trigger gets you the connection; the asset is the first real message after they accept. Do not paste it cold into a connection request.
- **Cold email:** the asset is the entire reason the email is not generic. The Loom thumbnail or the live fix URL *is* the personalization that clears the bar. The email body leads with their problem, links the asset, names fit, and stops.
- **Warm intro:** the introducer connects you; the asset is what you send first so you justify the warmth of the intro immediately.

Hosting: Loom for Form A (read receipts tell you they watched, which is a strong intent signal worth writing back to `state/leads.json`). A real deployed URL for Form B. Never gate the asset behind a form or a calendar link. It is a gift, not a lead magnet.

## The accompanying message

Problem-led, short, no em dashes, the asset does the heavy lifting. The message exists to frame the gift and name fit honestly.

Example (Form A, delivered in a Reddit DM after an earned reply):
> Saw your thread about the app timing out after you announced the seed. I pulled up your live dashboard and recorded a 2 minute Loom of what I think is actually slowing it down, link below. Short version: it looks like an N+1 on the customer list, which is exactly why it got worse as you grew, and it is a few-day fix, not a rewrite.
>
> I made this for you whether or not we ever work together, so use it either way. If it is helpful, the work we do is diagnosing the real bottleneck, committing to the outcome (this page holds at your real volume), and building the production version.
>
> Straight on fit: good fit if you have raised or have revenue and need this solid in weeks. Not a fit if you are pre-revenue and want the cheapest patch. We only take a couple of new builds a month, so I am picky. Either way the Loom is yours.

Example (Form B, delivered in a cold email after a funding trigger):
> Congrats on the seed round. I saw the checkout flow on yourproduct.com is throwing a 500 on mobile when you add a second item, so I rebuilt that one flow and deployed it here so you can click it: [url]. It handles the second item and works on mobile. Took an afternoon.
>
> I built it for you regardless of whether we work together. The reason I bothered: this is the kind of thing we do, take the exact flow that is breaking right after launch and make it production-solid, committed to the outcome rather than a pile of hours.
>
> Good fit if your prototype is straining under real users and you need it dependable fast. Not a fit if you are still pre-launch and exploring. We cap new builds at two onboardings at a time. The working version is yours either way, no strings.

Why these convert: the asset proves competence before any ask, the message leads with their problem and the outcome, the tech appears only as evidence, fit is named openly, scarcity is our real cap, and the gift genuinely stands alone.

## Matching the signal to the asset

The asset you build is dictated by the triggering signal already on the lead. This is the bridge from the phrase dictionary (`state/signal-dictionaries.json`) to the asset.

| Triggering signal | Asset to make | What you show |
| --- | --- | --- |
| "MVP is breaking under load" / "falling over post-launch" | Form A diagnosis | Network tab / slow endpoint on their live product, named bottleneck |
| "raised our seed and the codebase is a mess" | Form A diagnosis | Public symptom + the outcome-framed plan to harden, not rewrite |
| Visible, reproducible bug (500 on checkout, broken mobile flow) | Form B working fix | That one flow rebuilt and deployed, clickable |
| "founding engineer left" / "inherited a codebase nobody understands" | Form A diagnosis | What you can read from the live product about the gap, what you would stabilize first |
| "outgrew no-code / moving off Bubble" | Form A or small Form B | The one workflow that hit the wall, rebuilt as real code |
| Slow public page, poor Lighthouse, visible N+1 | Form B working fix | Their page vs your fast deployed version, side by side |

There is no new phrase dictionary here. This doc *consumes* the dictionaries the search docs build. The asset is the response to a matched phrase, not a new search surface.

## What to avoid

- **Generic Looms.** "Hi {firstName}, here is a video about how we help SaaS companies." This is the template-plus move and it is forbidden. If the Loom does not point at *their* specific failing thing, it does not send.
- **Over-investing before signal.** Building a Form B prototype for a lead with no triggering signal, no diagnosis, or a budget band that cannot justify it. The gate exists for a reason.
- **Feature-dumping.** Showing everything you could build instead of the one thing that is breaking. The asset names one problem and one outcome. Restraint is the proof of diagnosis.
- **Selling inside the asset.** The Loom diagnoses; it does not pitch. The pitch, lightly, lives in the accompanying message, after the gift.
- **Gating the gift.** Hiding the asset behind a form, a meeting, or a "reply to get the video." It is a gift or it is nothing.
- **Faking the fix.** A mockup dressed up as a working prototype. If you say it runs, it runs and they can click it. Faking it is worse than not sending.
- **Spraying for volume.** This asset is a finishing move for Hot leads. If you are making more than a handful a week, the gate is broken.

## SOURCING vs SENDING compliance

These are separate, as everywhere in this system.

**Sourcing (making the asset).** You are reading *public* evidence: a live product URL, a public repo, a public error, a posted thread. Reading and recording a public page you were pointed to is fine. Do not log into anything that is not yours, do not bypass auth, do not record gated or private areas, and do not deploy a fix using their data. A Form B fix runs on synthetic or your own sample data, never their production data. Respect each source platform's ToS for how you found them (see that channel's doc).

**Sending (delivering the asset).** The send follows the rules of whatever channel carries it: GDPR / CAN-SPAM / CASL for email, the platform DM rules for Reddit / LinkedIn. The asset does not change the compliance posture of the lead. Every delivery is human-approved (`approvalPolicy`), and the lead still carries `compliance { canEmail, requiresOptOut, region }`. If the lead's region requires opt-in for cold email, the asset does not override that; you wait for a compliant channel.

## How it writes to state

- **The asset attaches to the lead and the sequence.** On `state/leads.json`, record the asset on the triggering lead: `asset: { type: "diagnosis-loom" | "working-fix", url, builtFor: <signalId>, createdAt }`, tied to the **signal that justified it** so the Learning loop can credit it. The asset never exists without a triggering signal on the same lead.
- **The delivering message is a draft.** The accompanying message lands in `state/sequences.json` (or the lead's `messages`) as `status: draft` until human-approved, exactly like every other send.
- **Track reply lift, not just replies.** This is the point of the asset. Tag the message/sequence so `delivery-learning` can compute reply rate *with asset* vs *without asset* for the same offer and signal. Loom watch receipts and Form B click events feed back as intent signals on the lead (`signals: [{ type: "asset-viewed", ... }]`), which can promote a lead's temperature.
- **Grade the signal, not a new phrase.** The asset has no phrase dictionary of its own. Its success/failure grades the **triggering phrase** already in `state/signal-dictionaries.json` (a phrase whose leads convert *with an asset* tells the Learning loop that phrase is asset-worthy). Over time, `delivery-learning` learns which signals justify the build cost.

## Priority

**Highest reply-rate lever, deployed selectively.** Weight this channel as a *multiplier* on Hot leads found by the search docs, not as a standalone source. It is the most expensive asset per lead and the most effective, so the model spends it on the few leads where a real signal, a real diagnosis, and a fundable ICP all line up. Used at the right moment it is the strongest single thing we do; used at volume it stops being a gift and becomes spam. Run the search channels to find and diagnose; spend the asset to close.
