# ICP & Tier Reference

**Role: the shared dictionary.** Every other doc in this folder points here. This is not a channel; it is the reference table that tells the lead-intelligence and tier-classifier skills who counts as a lead, which tier they land in, what they can pay, how much of our capacity they burn, and which sales motion to run. When `reddit.md` says "qualify the poster" or `cold-email.md` says "researched, signal-triggered," this file defines what "qualified" means.

Read `README.md` first for positioning. The one sentence that governs everything below:

> We understand the problem, commit to the outcome, and build the production system that gets there.

That is why the tiers are sorted by *outcome value and production load*, not by company size for its own sake. A tier is a budget band plus a sales motion plus an onboarding cost, not a logo size.

---

## 1. The primary ICP (the anchor)

Everything else is secondary to this. Our highest-converting, best-margin lead is a **funded or revenue-bearing early-stage startup whose production system is in trouble.**

**Definition:**
- **Stage / funding:** pre-seed, seed, or Series A raised; or bootstrapped with real monthly revenue. There is a budget and a clock.
- **The problem (one of):** the MVP/prototype is breaking under real traffic; tech debt from a fast build is now blocking shipping; the no-code stack hit a wall; or the builder left (founding engineer departed, agency vanished, solo founder out of depth).
- **The shape of the need:** they do not need an idea validated. They have users, sometimes revenue, and a thing that works in the demo and dies in production. They need it to be *solid*, and they need that in weeks.

**Why this is the anchor:**
- The problem is **specific and observable** (a thread, a failing endpoint, a "founding engineer left" job post), so we can diagnose before we contact, which is the whole motion.
- The outcome is **nameable and worth real money** (it holds at your real traffic; you can ship again without breaking things).
- It is the position a "$300 chatbot" vendor cannot occupy. They sell a deliverable; we commit to the outcome.

**What the ICP is NOT (anti-ICP, down-weight or skip):** pre-product idea-stage with no funding, equity-only, "learning to code," "cheapest possible patch," side projects, students. These are the anti-signals in `signal-dictionaries.json`. They fail the budget floor (Section 5) and they do not have the problem we solve.

The primary ICP usually classifies as **T2 or T3** by budget, but it is a *cross-cutting intent profile*, not a single tier. A funded startup can be a T2 (mid-market spend) or, with a larger raise and a bigger surface, a T3/T4. The tiers below are the budget-and-motion lanes; the ICP is the problem we are hunting across all of them.

---

## 2. The four-tier taxonomy

The tier model exists so the system can route a lead to the right budget band, sales motion, and capacity cost. All four are valid; we weight toward the bands whose blended ACV clears our floor (Section 5).

| Tier | Segment | Monthly band | Typical ACV signal | Sales motion | Onboarding load |
| --- | --- | --- | --- | --- | --- |
| **T1** | Local SMB | $2.5k–4k/mo | Owner-led, single location/site | Fast, light-touch, fixed scope | ~1 eng-week |
| **T2** | Mid-market SMB | $4k–8k/mo | Multi-person, ops or growth lead | Consultative, scoped diagnosis | ~2–3 eng-weeks |
| **T3** | D2C / digital-native | $8k–16k/mo | Funded or revenue, real traffic | Outcome-led, paid diagnostic | ~3–5 eng-weeks |
| **T4** | Enterprise / scaled | $21k+/mo | Procurement, security review | Multi-stakeholder, pilot-then-land | 6+ eng-weeks |

Each tier is detailed below: firmographics, technographics, the intent signals that surface them, the decision-maker, buying-readiness tells, the onboarding/eng-week cost, and the matched motion.

---

### T1: Local SMB ($2.5k–4k/mo)

Local, owner-operated businesses with a digital problem that is small but real. The lowest band; the most volume-sensitive.

| Dimension | Detail |
| --- | --- |
| **Firmographic** | Single location or single-site operator; 1–20 staff; local service or trade; revenue local, not VC-backed. |
| **Technographic** | Off-the-shelf stack (Squarespace/Wix/WordPress, Square/Toast POS, a booking tool), one manual process that should be automated, no in-house engineering. |
| **Intent signals** | "this should be automated but," "drowning in [booking/scheduling/invoicing]," "my website is held together with plugins," a Reddit/Facebook-group ask in a local-business sub. |
| **Decision-maker** | The owner. One call, one yes. |
| **Buying-readiness** | They feel the pain weekly and have a number ("eating X hours"); they are price-anchored low and need fast, fixed scope. |
| **Eng-weeks / onboarding** | ~1 eng-week. Light. The risk is that low ACV plus per-deal onboarding overhead destroys margin at our cap. |
| **Matched motion** | Fast, fixed-scope, productized-offer-first. Diagnose lightly, quote a fixed number, deliver. Do not run a heavy consultative cycle on a T1 budget; the motion has to be as light as the band. |

**Routing caution:** T1 alone breaks the capacity model (Section 5). Use T1 to fill gaps and prove productized offers, never as the base load.

---

### T2: Mid-market SMB ($4k–8k/mo)

Established small businesses past the owner-does-everything stage, with a team and a real operational problem. The most common landing tier for the funded-startup ICP at the lower end of its raise.

| Dimension | Detail |
| --- | --- |
| **Firmographic** | 20–200 staff or a funded early-stage startup; multi-person team; a named ops, growth, or product owner exists; regional or early-national reach. |
| **Technographic** | A CRM and some SaaS sprawl; a custom-built internal tool or MVP that is now load-bearing; early signs of tech debt; possibly a no-code build that outgrew its platform. |
| **Intent signals** | "tech debt from our prototype," "outgrew Bubble/Make/Zapier," "manual process is eating X hours," "founding engineer left" (smaller co), "need to rebuild before we scale." |
| **Decision-maker** | Founder, COO, or head of ops/product. Usually one primary plus one influencer. |
| **Buying-readiness** | They have budget and a deadline; they have tried to fix it internally and stalled; they are comparing contractor vs agency vs hire. |
| **Eng-weeks / onboarding** | ~2–3 eng-weeks. The sweet spot for a 2-person studio: real scope, manageable surface. |
| **Matched motion** | Consultative, scoped diagnosis. Name the problem, propose the outcome, scope the build. This is the motion the playbook is tuned for. |

---

### T3: D2C / digital-native ($8k–16k/mo)

Funded or revenue-bearing digital-native companies with real traffic and a production system that is now the business. The **core landing tier for our primary ICP** when the raise is healthy.

| Dimension | Detail |
| --- | --- |
| **Firmographic** | Seed to Series A, or D2C/SaaS with meaningful MRR; real user traffic; the product *is* the company, so production reliability is existential. |
| **Technographic** | Custom application stack under load; observable failure modes (the "works in dev, dies under real traffic" pattern); queue/DB/infra pressure; a real codebase with a real owner who is overloaded or gone. |
| **Intent signals** | "MVP is breaking under load," "falling over post-launch," "raised our seed and the codebase is a mess," "spending more time firefighting than building," "can't ship features without breaking things." |
| **Decision-maker** | Founder/CTO, or a head of engineering. Technical buyer; they can read a diagnosis and will respect a sharp one. |
| **Buying-readiness** | Acute, time-boxed pain (a launch broke, traffic spiked, a key person left); funded so the budget is real; will pay for a paid diagnostic because the cost of staying broken is higher. |
| **Eng-weeks / onboarding** | ~3–5 eng-weeks. Substantial but bounded. Two of these is most of our capacity. |
| **Matched motion** | Outcome-led, often a **paid diagnostic** first (we read the system, commit to the outcome, then build the production version). Lead with their problem; reveal the tech after. |

---

### T4: Enterprise / scaled ($21k+/mo)

Larger or later-stage organizations with procurement, security review, and multiple stakeholders. Highest ACV, highest friction, longest cycle.

| Dimension | Detail |
| --- | --- |
| **Firmographic** | Series B+ or established mid-market/enterprise; a department (not a founder) owns the budget; legal, security, and procurement are in the loop. |
| **Technographic** | Mature stack with a specific high-value gap (a brittle internal system, an AI/automation initiative that stalled, an integration that nobody owns); existing engineering org we augment, not replace. |
| **Intent signals** | RFP-adjacent language, "we need a partner for," "our internal team is stretched on," a stalled initiative posted by a director; rarely surfaces in public complaint threads, more often via warm intro or LinkedIn trigger. |
| **Decision-maker** | A committee. Champion (director/VP) plus economic buyer plus security/procurement gatekeepers. |
| **Buying-readiness** | Slow but high-value; readiness shows as a named budget line and an internal sponsor, not a vent post. |
| **Eng-weeks / onboarding** | 6+ eng-weeks, plus security/legal overhead before a line of code. One T4 can consume a 2-person studio entirely. |
| **Matched motion** | Multi-stakeholder, **pilot-then-land**. Win a scoped paid pilot against a named outcome, prove it, expand. Never sell the whole platform on day one. |

---

## 3. Signal → tier mapping logic

Tiers are inferred from signals, not asked for. The classifier reads the enriched lead and assigns **tier + confidence + budget band + readiness**. Inputs, in priority order:

1. **Funding / revenue evidence** (Crunchbase raise, stated MRR, "just closed our seed"): the strongest budget-band predictor. A named seed/Series A pushes a lead toward T2–T3; Series B+ toward T4; no funding signal caps it at T1 until proven otherwise.
2. **Firmographic size** (headcount, locations, traffic): separates T1 (single-site/owner) from T2 (team) from T3 (real traffic) from T4 (department-owned budget).
3. **Technographic surface** (stack complexity, observable failure mode, whether a production system is load-bearing): a brittle-but-load-bearing custom app is T3; a single manual process is T1.
4. **Intent / readiness phrase** (from `signal-dictionaries.json`): the *triggering* phrase sets readiness and confirms the problem matches an outcome we deliver.
5. **Decision-maker reachability** (is the buyer one person or a committee?): committee implies T4 motion regardless of band.

**Worked mappings:**

| Triggering evidence | Inferred tier | Why |
| --- | --- | --- |
| "raised our seed and the codebase is a mess," live product, real traffic | T3 | Funded + load-bearing custom stack + acute production pain |
| "founding engineer left," small funded co, one internal tool | T2 | Builder-gap, bounded surface, single decision-maker |
| "this should be automated," single-location owner, no eng | T1 | Owner-led, light surface, price-anchored low |
| "we need a partner for [stalled AI initiative]," director posts, Series B | T4 | Department budget, committee, security review implied |
| "outgrew Bubble, need to move off no-code," revenue but no raise | T2 | Real budget via revenue, no-code wall, bounded rebuild |

---

## 4. How the tier-classifier routes

Each lead leaves classification with four fields the rest of the system reads:

- `tier`, T1–T4 (or `unknown`).
- `confidence`, high / medium / low, from how many independent inputs agree.
- `budgetTier`, the monthly band ($2.5–4k / $4–8k / $8–16k / $21k+).
- `readiness`, hot (acute, time-boxed pain or active buying language) / warm (problem present, no clock) / cold (fit but no current trigger).

**Routing rules:**
- **High confidence + readiness hot/warm** → route to the matched motion for that tier (Section 2) and draft outreach via the channel doc.
- **Low confidence** → **flag for manual review.** Do not auto-draft. A 2-person studio cannot afford to run a T4 motion on a misclassified T1, or vice versa. Low-confidence usually means a missing input (no funding evidence, ambiguous size); enrich and re-run, or have a human set the tier.
- **Tier conflicts with budget floor** → see Section 5. A correctly-classified T1 still gets blended against the floor before it consumes an onboarding slot.
- **Anti-signal present** → down-weight or drop before tier is even assigned (free / equity-only / pre-product idea-stage / cheapest).

Confidence is deliberately conservative. The cost of a wrong tier is a wasted onboarding slot, and slots are the scarcest thing we have.

---

## 5. The capacity reality (why the floor exists)

This is the constraint that makes the tier math matter. It is the same authentic scarcity used in outreach copy: it is real, so it is usable.

**The hard caps:**
- **8 active clients maximum.**
- **2 onboardings in flight at once** (onboarding is the bottleneck; it is the most eng-intensive, founder-attention-heavy phase).
- Two builders. Total capacity is finite eng-weeks per month.

**The blended floor:**
- **Blended ACV across active clients must clear ~$3,750/mo.** Below that, the studio does not sustain itself at 8 clients.
- The floor is *blended*, not per-deal. A few T1s are fine **if** they are balanced by T2–T4 deals that pull the average up.

**Why volume-T1 alone breaks the cap:**
- T1 bands at $2.5k–4k/mo. A roster of all-T1 sits at or below the ~$3,750 floor with **zero margin for the onboarding overhead** each deal carries.
- T1 carries ~1 eng-week onboarding *per deal*, and onboarding is capped at 2 in flight. Filling the funnel with low-ACV deals burns the scarcest resource (onboarding slots) on the lowest-value work.
- Result: 8 T1 clients is maximum effort for sub-floor revenue. The model only works when **T2/T3 deals anchor the roster** and T1/productized offers fill the edges.

**The operating implication for routing:**
- Weight lead sourcing and outreach effort toward **T2 and T3** (the primary-ICP landing tiers), keep **one T4 at most** in flight (it can eat the whole studio), and treat **T1 as gap-fill and productized-offer proving ground**, never as the base load.
- When two leads compete for the last onboarding slot, the classifier surfaces `budgetTier` and `readiness` so the human picks the one that protects the blended floor.

---

## 6. Positioning check (applies to every tier)

The tier sets the *band and motion*. It never changes the *position*. At every tier, the first move is the same: name the prospect's problem and the outcome they want, in their words, before any mention of what we build.

- **Good fit / not a fit** is named per tier, not hidden. A T3 example framing: "Good fit if you've raised or have revenue and need this solid in weeks, not someday. Not a fit if you're pre-revenue and want the cheapest patch."
- **No em dashes** in any outreach copy. No "10x," no "guaranteed ROI," no "seamless / revolutionary / transformation."
- **Genuine scarcity only:** the 8-client / 2-onboarding cap is the real reason we are selective. Use it; never invent a different number.
- **No template-plus:** a message must cite a specific researched fact (their post, their raise, their failing endpoint) or it does not send. The tier tells you the band; the *fact* is what makes the message real.

This doc is a reference, so it carries almost no outreach copy by design. For the actual messages, see the channel docs; this file only governs *who* they go to and *how hard* a lead is worth chasing.

---

## 7. Compliance (sourcing vs sending)

The tier model touches compliance because different tiers surface on different platforms, and each platform has its own sourcing rules.

**Sourcing (reading / enriching, governed by platform ToS):**
- T1 surfaces in local-business communities and public complaint threads (Reddit, Facebook groups): public reading is fine.
- T2/T3 surface on Reddit, Twitter/X (public reading fine), and via funding triggers on LinkedIn/Crunchbase (sanctioned API or manual-assisted path only, no scraping at scale).
- T4 surfaces mostly via warm intro or LinkedIn trigger; respect platform DM and connection rules.

**Sending (governed by GDPR / CAN-SPAM / CASL + platform DM rules):**
- Every lead carries `compliance { canEmail, requiresOptOut, region }` regardless of tier.
- `region` drives the regime (GDPR for EU/UK, CASL for Canada, CAN-SPAM for US). The validator blocks any send where `canEmail` is false or the region's opt-out / consent rule is not met.
- **Every send is human-approved.** Tier and confidence inform the draft; they never authorize an automatic send.

Tier never overrides compliance. A hot T4 with `canEmail: false` does not get emailed.

---

## 8. How this writes to state

This doc is read by the classifier and written *into* every lead. It also seeds and grades the tier dimension of the dictionaries.

- **`state/leads.json`**: every lead carries the classifier output: `tier`, `confidence`, `budgetTier`, `readiness`, the **triggering signal** (`signals: [{ type, summary, sourceUrl, recencyDays }]` plus the exact phrase that fired), and `compliance { canEmail, requiresOptOut, region }`. Low-confidence leads carry a `needsHumanReview: true` flag and are held out of auto-drafting.
- **`state/sequences.json`**: drafted outreach is tagged with the lead's tier so the **matched motion** (Section 2) is applied (light/fixed for T1, consultative for T2, paid-diagnostic for T3, pilot-then-land for T4). Drafts stay `status: draft` until human-approved.
- **`state/signal-dictionaries.json`**: phrases carry which tier they tend to predict; when the **Learning loop** grades a phrase by what converted, it also grades *which tier the phrase actually landed in*, so the signal→tier mapping (Section 3) self-corrects. A phrase that keeps producing sub-floor T1s gets down-weighted for sourcing effort even if it technically "converts."

**Priority note (how heavily we weight this in the model):** this is a **routing and governance reference, not a channel**, so it has no send volume of its own. Its weight is structural: it gates every other channel's output by tier and by the blended floor. The channels are weighted as in `README.md` (Reddit highest, warm intros highest-convert, LinkedIn/Crunchbase as funding-trigger feeders); this doc decides which of the leads those channels surface are *worth an onboarding slot*. Effort routes to **T2/T3 first** (primary ICP), **one T4 at most** in flight, **T1 as gap-fill**, with the blended ~$3,750 floor as the hard constraint the classifier protects on every routing decision.
