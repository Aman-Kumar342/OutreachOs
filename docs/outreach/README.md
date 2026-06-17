# Outreach Playbook: Index & Operating Model

How Outreach OS finds the right people and starts the right conversation. One file per outreach **type**; this index holds the positioning, the two-way flow, and the rules that apply to **every** channel.

## Positioning (read first: it changes every message)

We are not an "MVP shop" or an "AI automation vendor." Those are deliverables. The actual offer, one level up:

> **We understand the problem, commit to the outcome, and build the production system that gets there.**

Consequences for outreach:
- **Lead with their problem and the outcome they want, in their words.** Never lead with "I build AI agents / MVPs / automations."
- We sell **diagnosis + outcome + production-grade delivery**, not a technology. The tech (MVP rebuild, AI automation, multi-agent system) is *how*, revealed after the problem is named.
- This is a **category position** (consultative, outcome-led). It is the thing competitors selling "a chatbot for $300" cannot copy.

## Step 0: Discovery (runs first, before everything)

Before any of this, **Step 0 Discovery** runs the competitor + market keyword sweep that tells us who we are up against and where the white space is. Framework and keywords live in `state/search-framework.json`; it is run by `skills/search-discovery/SKILL.md` and feeds `state/competitor-discovery.json` + `state/market-benchmarks.json`. Decide-the-offer (below) is sharper when it runs against a fresh competitive landscape. See `docs/search-framework.md`.

> Two keyword systems, do not confuse them: `state/search-framework.json` = Step 0, discovers **competitors + market**. `state/signal-dictionaries.json` = Step 4, discovers **individual leads**.

## The two-way flow

The canonical order is **decide the offer/tier focus first, then run lead-first signal search within it.** You never blind-search every signal across the whole market. You pick which offer and which buyer tier you are working, then hunt for in-pain leads inside that focus and tailor per lead. Both stages write to the same state (`leads`, `offers`, `sequences`, `deals`).

### STEP 1: Decide the offer/tier focus (don't blind-search)
```
1. opportunity-intelligence picks the offer × buyer tier × segment to work now
2. that choice scopes the signal phrases, platforms, and ICP filters to search
3. ICP & tiers governs which leads earn an onboarding slot (real 8-client cap)
```
Use when: always, as the framing step. Choosing the focus first is what keeps search targeted instead of scanning the whole market and chasing leads you cannot serve.

### STEP 2: Lead-first signal search within the chosen focus (signal → diagnose → tailor)
```
1. SEARCH signals across platforms, scoped to the chosen offer/tier → find people in real pain right now
2. SHORTLIST best-fit leads (fundable, reachable, real)             → leads.json (Hot/Warm), compliance-tagged
3. DIAGNOSE the specific problem from public evidence              → per-lead problem statement
4. TAILOR the outcome-offer for THAT lead                          → offers.json, priced to outcome
5. OUTREACH that leads with their problem                          → sequences.json, human-approved send
6. → SALES → DELIVERY → LEARNING (grades which signals/phrases converted)
```
Use when: every lead, inside the focus set in Step 1. The message and the offer are shaped to the diagnosed problem, not sent as a template.

### Bespoke offers can still emerge from a diagnosed lead
The order above sets the focus first, but it does not lock the offer. When a diagnosed lead surfaces a problem the current focus does not cover, the offer can **emerge bespoke from that diagnosis** and feed the proof library. The Learning loop promotes a repeatedly-won bespoke offer into a productized one, which then becomes a focus you can choose in Step 1. So the two stages are not in conflict: Step 1 scopes the search, Step 2 tailors per lead, and bespoke wins flow back into what Step 1 can pick next.

## Where each outreach type fits

**Channels (where a conversation actually starts).** Each is a *search/diagnose* or *standing* surface with its own outreach motion and examples.

| Type | File | Primary use | Weight (our model) |
| --- | --- | --- | --- |
| Reddit | [reddit.md](reddit.md) | Signal phrases in the open; our proven channel | **Highest** |
| Twitter/X | [twitter-x.md](twitter-x.md) | Public builder pain, launch threads | High |
| LinkedIn | [linkedin.md](linkedin.md) | Funding/hiring **trigger** source → feed funnel | High (as feeder) |
| Cold email | [cold-email.md](cold-email.md) | Researched, signal-triggered direct | Medium |
| Communities (async) | [communities.md](communities.md) | Indie Hackers, Hacker News | Medium |
| Communities (live) | [discord-slack.md](discord-slack.md) | Founder Slacks / vertical Discords; live-help to invited-DM | Medium |
| Inbound / build-in-public | [inbound-content.md](inbound-content.md) | Content that pulls leads to us | High (compounding) |
| Warm intro / referral | [warm-intro.md](warm-intro.md) | Network + past-client + investor referral | **Highest convert** |
| Launch window | [launch-window.md](launch-window.md) | Product Hunt / Demo Day, 3–6mo later | Medium |

**Research, reference & assets (no send of their own, they feed and govern the channels above).**

| Type | File | Primary use | Weight (our model) |
| --- | --- | --- | --- |
| Funding triggers | [funding-triggers.md](funding-triggers.md) | Crunchbase / accelerators / news → manufacture high-intent leads | **Highest as feeder**, route never blast |
| Research & enrichment stack | [research-enrichment-stack.md](research-enrichment-stack.md) | Identity → firmo/techno/demand → Claude tier-classifier | Foundational (under every channel) |
| ICP & tier reference | [icp-and-tiers.md](icp-and-tiers.md) | Who counts, which tier, budget band, capacity floor | Foundational (governs routing) |
| Loom / prototype audit | [loom-prototype-audit.md](loom-prototype-audit.md) | Diagnosis Loom or working fix attached to a Hot lead | Highest reply-rate lever, used selectively |

Practical sequencing for us: **Reddit + inbound at the top (proven, owned), LinkedIn/Crunchbase as the funding-trigger feeder, Twitter third, warm intros and live communities worked in parallel.** The research/reference docs run *underneath* all of them: funding triggers and the enrichment stack manufacture and qualify the leads, ICP & tiers governs which leads earn an onboarding slot, and the Loom/prototype audit is the finishing move spent on the few Hot leads where it tips the reply.

## Rules that apply to every channel

**Style (non-negotiable):**
- **No em dashes.** No "10x", no "guaranteed ROI", no "revolutionary/seamless/transformation."
- Plain, specific, short. Reference *their* exact situation, not a persona.
- **"Good fit / not a fit" framing**: name who this is and isn't for. It signals selection, not desperation.
- **Genuine scarcity only.** Our real 8-client / 2-onboarding cap is authentic scarcity. Use it; never fake it.

**Signal over keyword.** Search for buying-signal *phrases* ("our MVP is falling over post-launch", "raised seed and the codebase is a mess"), not broad keywords ("SaaS", "AI"). Each offer owns a phrase dictionary that the Learning loop refines by what actually converts. See `state/signal-dictionaries.json`.

**Sourcing vs sending compliance are different things.**
- *Sourcing* (reading public posts, enriching) follows each platform's ToS (see each file). Reddit/Twitter public reading is fine; LinkedIn/Crunchbase scraping needs a sanctioned path (API or manual-assisted).
- *Sending* follows GDPR / CAN-SPAM / CASL and each platform's DM rules. Every send is **human-approved** (`approvalPolicy`), every lead carries `compliance { canEmail, requiresOptOut, region }`, and the validator blocks ineligible sends.

**Personalization bar.** "Template-plus" (same template + a merged first name/company) is detected and filtered. A message must reference a **specific researched fact** (their post, their launch, their funding, their stated pain) or it does not go out.

**Human-in-the-loop.** The system drafts; a human approves every send to a Hot lead, every price, every proposal. Outreach copy lives as `draft` until approved.

## How this wires into the system

- **State:** `state/signal-dictionaries.json` (phrases + per-platform queries per offer), `state/leads.json` (+ `compliance`), `state/sequences.json`, `state/offers.json`.
- **Skills:** `lead-intelligence` runs the search per this folder; `outreach-sales` composes from the matched signal + diagnosed problem + closest proof; `delivery-learning` grades which phrases/platforms converted and reweights `source-weights.json` at the phrase level.
- **Per-doc shape:** every file below uses the same sections, *When to use · ICP & native filters · Research method · Signal-phrase dictionary · Outreach motion (with examples) · What to avoid · ToS/compliance · How it writes to state · Priority.*
