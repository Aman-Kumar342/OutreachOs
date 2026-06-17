# Revenue Intelligence Engine: v5.0

> **Canonical spec. This supersedes v4** (`docs/parsed/revenue-intelligence-engine-spec-v4.md`). This is the product source of truth for Outreach OS. Companion structured outline: `docs/parsed/revenue-intelligence-engine-spec-v5.json`. Gap analysis and plan of action: `docs/V5-GAP-ANALYSIS-AND-PLAN.md`.

**Tiered, Claude-Native, Capacity-Aware Lead Engine for $5k to $30k MRR**

*Supersedes v4.0. v4 added the External Intelligence layer (sense the market). v5 keeps that and bolts on three things v4 was missing: (1) a tier-based ACV strategy that actually clears the 8-client cap, (2) an honest multi-agent architecture that ships instead of breaks, and (3) Claude Code as the runtime where the engine actually lives.*

---

## 0. TL;DR

You're capped at 8 clients and 2 onboardings per month. The only way to $30k MRR inside that cap is to raise ACV, not lead volume. v4 said that. v5 tells you exactly what tier mix gets you there and how to build the lead engine that fills it.

**The target tier mix (Path B, 6 active clients, 2 slots of headroom):**

| Tier | Clients | Avg MRR | Subtotal |
|---|---|---|---|
| T1 (local owner-op) | 1 | $3,000 | $3,000 |
| T2 (mid-market SMB) | 3 | $4,500 | $13,500 |
| T3 (D2C / scaling SaaS) | 2 | $9,000 | $18,000 |
| **Total** | **6** | **$5,750** | **$34,500** |

T1 is proof-generation, not your MRR engine. T2 is the workhorse. T3 carries margin. T4 (enterprise, $21k+) is an optional anchor if a warm intro shows up, not something to chase cold.

**Three architectural commitments:**

1. **Sense, decide, source, sell, deliver, learn (in that order).** Offer first, leads second. Never invert.
2. **Orchestrator plus 6 to 10 specialist subagents, single-threaded writes, human checkpoints.** Sell the "20-agent team" deliverable framing if it helps close the deal, but build the honest version. The data on autonomous 50-agent swarms is clear: they fail.
3. **Claude Code is the runtime.** Six skill files turn Claude into the lead-typing and custom-offer engine. This is your differentiation versus the no-code Make/n8n crowd.

---

## 1. The Four-Tier Architecture (carried from v4)

| Tier | Engines | Job |
|---|---|---|
| **External Intelligence** | Market, Competitor, Trend, Hiring, Funding | Sense what the market wants and what rivals are doing |
| **Internal Intelligence** | Business, Offer, Lead, Opportunity | Decide what we should sell, to whom, at what price |
| **Execution** | Outreach, Sales, Delivery | Win the deal and deliver the result |
| **Learning** | Feedback loops | Improve every layer above from real outcomes |

**Effort allocation:** 20% External, 40% Internal, 30% Execution, 10% Learning.

**Design principles:**

- Sense continuously, decide at the intersection of demand and capability.
- Treat pricing as a live signal, not a fixed list.
- Speed-to-revenue is the optimization target.
- Capacity-aware by construction (8 clients, 2 onboardings/mo is a hard input).
- Closed-loop learning; every prediction graded.
- Human-in-the-loop at high-stakes points (pricing, positioning, hot-lead messages).

---

## 2. The Canonical Flow (the order matters)

```
1. BUSINESS INFO -> 2. SENSE -> 3. DECIDE OFFER -> 4. SOURCE LEADS ->
5. OUTREACH -> 6. SALES -> 7. DELIVERY -> 8. LEARN (loop)
   (once)        (daily)    (what to sell)    (who fits it)
                                                          (feeds back to 2 and 3)
```

| # | Step | Reads | Writes | Human gate |
|---|---|---|---|---|
| 1 | Business info (services, capability, pricing, capacity, goals) | (none) | system-state.json | none |
| 2 | Sense market (demand, competitors, trends, hiring, funding) | system-state | market-signals, competitors, trends | low-confidence flagged |
| 3 | Decide what to sell (score offer x segment on demand, capability, margin, capacity) | signals, system-state | opportunities, offers | price + positioning |
| 4 | Source leads for the winner (tier-classify, enrich, signal-detect, score, tier H/W/C) | opportunities | leads | won't lower the bar when capacity is tight |
| 5 | Outreach (signal-triggered, personalized sequences; Loom + prototype for Hot) | leads | sequences, approvals | send |
| 6 | Sales (replies, call coach, proposal, deal scoring) | leads, deals, competitors | deals | price + proposal |
| 7 | Delivery (plan, milestones, case study, consumes onboarding slot) | deals | deals, capacity, proof | none |
| 8 | Learn (grade predictions vs closes, reweight sources, update ICP/offers/pricing) | learning-log | learning-log, source-weights | changes |

**Why this order:** you're capped. You cannot afford to fill 8 scarce client slots with whatever a broad search returns. Step 3 makes sure the thing you sell is high-ACV and un-saturated first. Every lead in step 4 and every approval in step 5 then points at the offer that actually moves you toward $30k.

---

## 3. The Four-Tier ACV Strategy (new in v5)

### 3.1 The capacity math

| Path | Clients | Avg MRR | Total MRR | Fits cap? |
|---|---|---|---|---|
| A: hold pricing, fill cap | 8 | $3,000 | $24,000 | Short by $6k |
| **B: raise ACV** | **8** | **$3,750+** | **$30,000+** | **Yes** |
| C: hire a third engineer | 10 | $3,000 | $30,000 | Needs hire |

**Path B is the only path that fits without hiring.** External Intelligence is the lever. Voice agents fell from $3.0k to $2.2k average; claims automation and vertical workflows held. The engine picks the latter.

### 3.2 The four tiers (named, priced, sourced, sold)

**Tier 1: Local owner-operator ($2,500 to $4,000/mo)**
- *Buyer:* owner of a 1-20 person local service business (dental, HVAC, home services, salons, real estate solo).
- *Pain:* missed calls, no follow-up, bad reviews, hiring a receptionist.
- *Offer:* one named workflow (intake to CRM to follow-up to review request), flat price, 30-day stabilization.
- *Defensibility:* a $300 Vapi voice agent kills a standalone $2,500 voice offer. You win by selling **the whole front-desk workflow**, not "an AI chatbot."
- *Cycle:* days. Loom + 1-page offer + 20-min call.
- *Eng-weeks:* 1-2. Onboarding load: light.
- *Role:* fast proof generation and referrals. Not your MRR engine.

**Tier 2: Mid-market SMB ($4,000 to $8,000/mo)**
- *Buyer:* ops manager or VP at a 20-50 person multi-location business (insurance, healthcare, legal, real estate brokerage, B2B services).
- *Pain:* CRM hygiene, document abstraction, renewal sequences, claims/FNOL intake, RFP/proposal generation.
- *Offer:* current-cost baseline (volume x minutes x loaded rate) to proposed multi-step system to quantified hours/cost saved + payback period to architecture diagram to 2 vertical-matched case studies to pilot option.
- *Defensibility:* integration depth + ROI math. "$8,000 with a 4-month payback based on 120 monthly hours removed" beats "$8,000."
- *Cycle:* 2-4 weeks. Demo to paid pilot/discovery to propose to close.
- *Eng-weeks:* 2-4. Onboarding load: moderate.
- *Role:* **the workhorse.** Highest ratio of defensible price to delivery effort.

**Tier 3: D2C / scaling SaaS ($8,000 to $16,000/mo)**
- *Buyer:* founder or head of growth at a $1M-$50M revenue D2C brand or post-seed SaaS.
- *Pain:* post-purchase retention, customer support deflection, paid-ads creative velocity, AEO/GEO content, attribution.
- *Offer:* velocity framing to "your AI marketing team" roster (10 named agent roles the buyer recognizes) to channel-by-channel output projection to attribution/ROI model to D2C case studies to working prototype of one agent.
- *Defensibility:* custom, integrated, owned systems with a named operator. Versus Enrich Labs at $99/mo or full agencies at $8k-$25k/mo, you sit in the middle with ownership the SaaS can't offer and velocity the agency can't match.
- *Cycle:* 2-6 weeks. Founder-led, prototype-driven.
- *Eng-weeks:* 3-6. Onboarding load: heavy.
- *Role:* **margin carrier.** Where the ACV math actually works.

**Tier 4: Enterprise ($21,000+/mo)**
- *Buyer:* VP, Director, or CXO at a 250+ person enterprise with named "Head of AI" or AI pilot in press.
- *Pain:* tier-1/2 support, sales research, IT helpdesk, compliance/contract review, financial close, document processing.
- *Offer:* full proposal + deck to problem to scope to multi-agent architecture to integration/security/compliance posture (SOC2, data handling) to phased rollout to ROI model to vertical references to SOW.
- *Defensibility:* named results in their vertical + security review + procurement readiness. Decks get forwarded as .pptx files; build them in Beautiful.ai, not Gamma.
- *Cycle:* 1-3 months. Discovery to POC to procurement/legal/security to SOW.
- *Eng-weeks:* 6-12 + ongoing. Onboarding load: very heavy (a single T4 onboarding can eat the whole month's slot).
- *Role:* **anchor only if warm intro exists.** Do not chase cold. One T4 client materially de-risks the target but you must reserve capacity.

### 3.3 The mix targets

**Primary plan (no enterprise needed):**
- 3 x T2 @ $4,500 = $13,500
- 2 x T3 @ $9,000 = $18,000
- 1 x T1 @ $3,000 = $3,000
- = **$34,500 MRR from 6 clients, 2 slots of headroom.**

**Alternative with T4 anchor:**
- 1 x T4 net retainer @ $8,500
- 3 x T2 @ $4,500 = $13,500
- 1 x T3 @ $9,000 = $9,000
- = **~$31,000 from 5 clients.**

If T1 close rate is genuinely high and delivery is 1 eng-week, tilt slightly more T1. If a T3 churns inside 90 days, the scope wasn't tight enough; fix retainer scope (monitoring, monthly reporting, expansion cadence) before adding another.

---

## 4. External Intelligence Layer (carried from v4, sharpened)

Daily background jobs that notice before the team does when demand moves, competitors crowd in, or a new category appears.

### 4.1 Market Intelligence

| Source | Tracks | Question |
|---|---|---|
| LinkedIn | Viral automation posts, founder wins, hiring trends, ops complaints | What are businesses struggling with this month? |
| Reddit | Agency, SMB, vertical pain points across r/SaaS, r/AI_Agents, r/startups | What are people complaining about? |
| Product Hunt | New AI products, traction categories | What solutions are entering the market? |
| G2 | Fastest-growing categories, review trends | What tools are businesses adopting? |
| Crunchbase | Funding rounds, new startups | Who suddenly has money? |
| YC company directory | Just-batched and 4-12 month post-batch companies | Who's about to hit the rebuild wall? |
| Job boards | LinkedIn Jobs, Indeed, Greenhouse for manual roles (support, claims, schedulers) | Who's hiring for work we can automate? |

### 4.2 Competitor Intelligence

- **Agency competitors:** services, offers, pricing, case studies, verticals, guarantees, positioning.
- **AI startups:** YC, Product Hunt, TechCrunch. What are startups productizing that agencies still do by hand?
- **Outreach analysis:** capture competitor cold emails, store subject lines, hooks, offers, guarantees. Avoid saturated angles in your own messaging.

### 4.3 Trend, Hiring, Funding

- **Trend:** cross-source synthesis into named demand shifts (e.g., "voice agents" cooling, "AI employees" rising).
- **Hiring:** aggregates job-board signals into automation-demand indicators by vertical and role.
- **Funding:** fresh-budget detection feeds both Opportunity Intelligence (where money is moving) and the lead-level Buying-Signal Agent.

### 4.4 Weekly Revenue Intelligence Report

One report the team acts on each week:
- Market summary (which verticals' demand moved)
- Competitor summary (who launched what, where pricing moved)
- Opportunity summary (which offer x segment is the recommended push)
- Threat summary (which categories are saturating, lower priority)

---

## 5. Internal Intelligence Layer (extended for tiers)

### 5.1 Business Intelligence

Structured, queryable model of the agency: service catalog, capability registry, pricing/margin model, proof library, delivery capacity (2 engineers, 8 clients, 2 onboardings/mo), financial goals ($5k to $30k MRR).

### 5.2 Offer Intelligence

Up to 20 ranked offers scored on ROI, ease of sale, delivery effort, competition, and margin. Demand and pricing from External Intelligence reshape the ranking automatically. Cooling, price-eroding categories get demoted.

**Saturation hooks to never use:**
- T1: "I'll build you an AI chatbot/voice agent"
- T2: "automate your workflows with AI"
- T3: "10x your marketing with AI agents"
- T4: "AI transformation"

These are all filtered now. Lead with a specific named workflow and a quantified outcome instead.

### 5.3 Lead Intelligence with Tier Classifier (new in v5)

ICP configuration, multi-platform sourcing, enrichment, buying-signal detection. The new piece: a **tier classifier** that types every enriched lead before scoring.

**Signal taxonomy to tier:**

| Tier | Firmographic | Technographic | Buying-readiness |
|---|---|---|---|
| T1 | 1-20 employees, single/few locations, owner-op in decision chain, local SIC/NAICS | GoHighLevel, Square, basic CMS, no funding | Missed-call pain, bad reviews, "hiring a receptionist" |
| T2 | 20-50 employees, multi-location, ops/VP titles, vertical industry | Salesforce/HubSpot CRM, vertical AMS (EZLynx, Applied Epic) | Hiring ops/RevOps, recent tool adoption, growth signals |
| T3 | $1M-$50M revenue, founder/head-of-growth titles | Shopify/BigCommerce + Klaviyo + Triple Whale, visible ad spend (Meta Ad Library), high traffic (SimilarWeb) | Scaling ad spend, hiring marketers, launching SKUs |
| T4 | 250+ employees, multiple VPs/Directors/CXOs, public/funded | Salesforce/Workday/ServiceNow enterprise stack | "Head of AI" hire, AI-pilot press, RFP language on careers page |

**Data sources per signal:** Apollo (firmographics + intent), Clay (waterfall enrichment across 150+ providers, raises coverage from ~40% to ~78%), BuiltWith (technographics), SimilarWeb (traffic + ad intel), LinkedIn Sales Nav (titles, hiring), Crunchbase (funding), Meta Ad Library (D2C ad spend), Bombora/6sense (third-party intent at scale).

**Routing:** enrich to Claude semantic classification (not keyword) to tier + confidence + budget band + readiness score to route to tier-specific offer, price, outreach motion. Low-confidence flagged for manual review, never mis-tiered.

### 5.4 Opportunity Intelligence

Scores every (offer x segment x tier) on live demand, competitor density and pricing, internal capability and margin, and remaining delivery capacity. Returns a ranked list of pushes.

**Worked example:** voice agents have demand up but competition up and pricing down 40%, de-prioritize. Claims automation has demand up, competition moderate, pricing stable, push. The engine demotes the saturated category and promotes the un-saturated one without you having to notice.

---

## 6. Lead Sourcing: The Platform Stack (new in v5, expanded from chat)

Platforms split into five roles. A platform can sit in more than one but assigning a primary role tells you which query to run there.

### 6.1 Trigger sources (who just hit a buying moment)

| Platform | Best for | Notes |
|---|---|---|
| **Y Combinator** (`ycombinator.com/companies`) | T3 sweet spot, T2 secondary | Filter by batch (W25, S25, F25, W26) + industry. 4-12 months post-batch = "MVP is breaking" wall. Scrape company URLs + founder names, enrich emails separately. Work at a Startup reveals hiring intent + stack. |
| **Crunchbase** | All tiers | Filter by round size ($500K-$5M for T3, $5M+ for T4), date (last 90 days), industry. Pro ~$50-100/mo. |
| **AngelList/Wellfound** | T3 | Strong for early-stage YC-adjacent. Job listings reveal stage + stack. |
| **LinkedIn Jobs** | T2, T3 | Underrated funding signal. 12-person startup posting "Senior Full-Stack (urgent)" after 8 months of silence = they just got money. |
| **BuiltWith / Wappalyzer** | T2, T3 | Filter for companies running prototype-grade stacks at a size where they should have moved past it. "You're outgrowing this stack" hook. |
| **TechCrunch, Sifted, The Information** | T3, T4 | Funding outside Crunchbase coverage. Sifted for EU. |
| **Product Hunt launches** | T3 | The launch is a signal; the 6-month-post-launch is when rebuild conversations happen. Track + delayed sequence. |

### 6.2 Pain and intent surfaces (where founders show they're hurting)

| Platform | Best for | Notes |
|---|---|---|
| **Reddit** | T2, T3 inbound + outbound | Your strongest channel. Subs: r/SaaS, r/startups, r/Entrepreneur, r/ycombinator, r/EntrepreneurRideAlong, r/cofounder, r/microsaas. Search for signal phrases: "rebuild," "tech debt," "MVP breaking," "founding engineer left," "we just raised." Public comment-then-they-DM-you converts; cold DMs get reported. |
| **Twitter/X** | T3, T4 founder pain | Lists: YC founders, build-in-public, recently funded CEOs. Search: `(rebuild OR refactor) (mvp OR prototype) min_faves:5`, `"founding engineer" (left OR quit)`. Reply publicly, DM after engagement. |
| **Indie Hackers** | T2, lower T3 | Smaller, ICP-dense. Skews lower budget than YC. Where mid-stage SaaS rebuilds get discussed openly. |
| **Hacker News** | T2, T3, T4 | "Who is hiring" monthly thread is a goldmine of stage + stack + pain. Show HN like Product Hunt. Funding-announcement comments often have ex-employees revealing problems. |
| **Founder Slack/Discord** (On Deck, Pallet, SPC) | T3, T4 warm intros | Can't outbound, can listen. Joining costs time + credibility, not money. |
| **LinkedIn (content surface)** | T2, T3 | Founder pain posts. Search hashtags #buildinpublic, #saasstartup, #cto. Comments are public + warm-DM-able. |

### 6.3 Enrichment (names to reachable contacts)

| Tool | Use case | Cost |
|---|---|---|
| **Apollo.io** | Full-stack: DB + email finder + sequencer + intent | $50-150/mo |
| **Hunter.io** | Email finder only, cheaper | $30-100/mo |
| **Clearbit (Breeze)** | Reverse: email to identity | HubSpot-bundled |
| **RocketReach / ContactOut / Lusha** | LinkedIn Chrome ext, phone numbers (Lusha) | $50-100/mo |
| **LinkedIn Sales Nav** | Best filter set in the industry (title + size + funding stage + activity) | ~$100/mo |

Pick one DB + one finder. Don't run five.

### 6.4 Orchestration and signal monitoring

| Tool | Use case |
|---|---|
| **Clay** | Stacking signals across providers + AI prompts per row + webhook output. Start $150/mo. |
| **Common Room** | Tracks signals across GitHub, Slack, Reddit, Discord. |
| **Champify** | Job-change tracking. Useful as you accumulate past clients. |
| **PhantomBuster** | Browser automation for LinkedIn/Twitter/Instagram. Shaky TOS, use from secondary accounts. |
| **Instantly / Smartlead / Lemlist** | Cold email infrastructure: warmup, deliverability, A/B, reply detection. Required above ~30/day. |

### 6.5 Outreach surfaces (how you actually send)

| Channel | When it works | When it doesn't |
|---|---|---|
| **Cold email** | Specific trigger reference in line one | Generic "I help businesses with AI" |
| **LinkedIn connection + note** | Reference recent post | InMail at scale (poor convert) |
| **Twitter DM** | After public reply exchange | Cold DM (rots in "message requests") |
| **Reddit DM** | After they DM you from a thread | Unsolicited (gets reported) |
| **Loom video** | Hot leads (funded + matched signal + active hiring) | T1 (overkill, just a 1-page offer) |
| **Phone / cold call** | T2/T3 with founder phone in Apollo | T1 owner-op (use SMS-back) |

### 6.6 Tiered channel weighting

| Tier | Trigger | Pain surface | Outreach |
|---|---|---|---|
| T1 | LinkedIn Jobs + Google Maps + Yelp | Local FB groups, Nextdoor | DM + 1-page Loom |
| T2 | LinkedIn Sales Nav + LinkedIn Jobs | LinkedIn content + Reddit | Cold email + LinkedIn |
| T3 | **YC + Crunchbase + Product Hunt** | **Reddit + Twitter + IH** | Cold email + Loom + Reddit inbound |
| T4 | Crunchbase + TechCrunch + LinkedIn Sales Nav | Press, LinkedIn exec posts | Warm intro only |

Reddit and YC are weighted heaviest because Reddit is your proven channel and YC is the densest source of T3-ICP companies on the internet.

---

## 7. Execution Layer (outreach, sales, delivery)

### 7.1 Outreach (extended from v4 5.1)

v4 listed: multi-channel sequences with conditional branching, gap-aware personalized messaging, proof-of-value, deliverability stack, cold-call prep, Website Personalization Agent, prototype/Loom teasers, social-trigger outreach, multi-dimensional personalization.

**What v4 missed and v5 adds:**

- **Reddit as a primary outreach channel**, not just a market-sensing source. Signal-triggered comment replies, "good fit / not a fit" promo posts in designated threads (r/SaaS Share-Your-SaaS, r/startups Feedback Friday, r/indiehackers), DMs only after they engage. 90/10 rule (90% value, 10% promo).
- **Twitter/X reply-then-DM** as a documented channel for T3/T4.
- **Inbound from content** (your Reddit posts, IH posts, occasional case-study threads). Treat as a real channel with its own scoring.
- **Indie Hackers and Product Hunt comment outreach** for T3.
- **Tiered outreach motion** (see below).

### 7.2 Sales motion per tier

| Tier | Motion | Cycle | Proof asset |
|---|---|---|---|
| T1 | DM/inbound to Loom + 1-page to 20-min call to close | Days | Loom demo |
| T2 | Demo to paid discovery to propose to close | 2-4 weeks | Case study + ROI model + pilot |
| T3 | Inbound/warm to prototype to propose to close | 2-6 weeks | Working prototype + D2C case study + deck |
| T4 | Discovery to POC to procurement/legal/security to SOW | 1-3 months | Pitch deck + ROI model + security review + named references |

### 7.3 Sales Intelligence (carried from v4)

Reply intelligence (sentiment classification, AI reply drafting, bounce handling), Call Coach (likely objections, winning angles, close strategy), Proposal Generator (scope, timeline, ROI, pricing benchmarked against live competitor pricing so proposals stay competitive without undercutting margin), Deal Scoring (live close-probability so the team focuses on winnable, capacity-fitting deals).

### 7.4 Delivery Intelligence

Auto delivery plan (project plan, milestones, architecture, tasks, risk register from signed scope), capacity-linked onboarding (each project consumes an onboarding slot, throttle reacts immediately), case-study generation (writes a structured, quantified case study back to the proof library on every win).

**Eng-weeks per tier:** T1 ~1-2, T2 ~2-4, T3 ~3-6, T4 ~6-12 + ongoing.

**Concurrent capacity for 2 engineers:** 6-8 active retainer clients if delivery is productized. T4 counts as 2-3 slots of attention.

---

## 8. The Multi-Agent Reality (new in v5)

This is the section that protects you from overpromising and over-engineering.

### 8.1 What's real

- **Anthropic's production research system** uses orchestrator + 3-5 subagents in parallel. Only complex jobs spawn more than 10. An early bug had it spawning 50 for simple queries.
- **Pan et al. UC Berkeley (Dec 2025, arXiv:2512.04123):** survey of 306 production practitioners across 26 domains. 68% of deployed agents execute fewer than 10 steps before human intervention. 47% under 5 steps. 85% of in-depth case studies use custom (non-framework) implementations. 92.5% of deployed agents serve humans, not other software.
- **Cognition's Walden Yan (June 2025):** "running multiple agents in collaboration only results in fragile systems. The decision-making ends up being too dispersed and context isn't able to be shared thoroughly enough between the agents." 2026 follow-up: "multi-agent systems work best today when writes stay single-threaded and the additional agents contribute intelligence rather than actions."
- **Token cost:** multi-agent uses ~15x the tokens of a chat. Token usage explains 80% of variance in performance.

### 8.2 What's marketing

Literal "50-agent" or "100-agent" fully-autonomous teams running unsupervised. The data says these fail.

### 8.3 How to sell + build it

**Sell the deliverable as "your AI marketing team" (10 roles the buyer recognizes).** Build the honest version: orchestrator + 6-10 specialist subagents with parallel reads, single-threaded writes, a verification pass, and human checkpoints.

**Concrete T3 D2C "10-agent marketing team":**
1. Research agent
2. Content agent
3. Email/Klaviyo agent
4. SEO/GEO agent
5. Paid-ads (Meta Advantage+) agent
6. Creative-variant agent
7. Analytics/attribution (Triple Whale) agent
8. Social agent
9. QA/brand-voice agent
10. Post-purchase retention agent (highest-ROI wedge)

Buyer sees: weekly content output, email flows, ad-creative variants, attribution dashboard.

**Framework picks (2026):** LangGraph for stateful production workflows (cheapest tokens, fastest latency, Klarna/Replit use it). Claude Agent SDK is the natural home for this engine (native subagents, MCP, skills, hooks, Memory API). CrewAI fastest to prototype but ~3x token overhead. AutoGen in maintenance mode. Microsoft Agent Framework GA April 2026.

**Pricing model:** per-team/outcome, never per-agent. Per-agent invites the "why 20 agents?" interrogation.

---

## 9. The Claude-Native Runtime (new in v5)

This is the unfair advantage. Six skill files turn Claude Code into the lead-typing and custom-offer engine.

### 9.1 Skills (in `~/.claude/skills/` or project `.claude/skills/`)

Each is a SKILL.md folder with YAML frontmatter (name + description as the trigger) and a lean body (~1,500-2,000 words). Push detail to `references/`, executable parsing to `scripts/`, templates to `assets/`. Progressive disclosure: ~100 tokens scanned at startup, full load only on match.

1. **`lead-intake`** normalize raw lead (form/DM/CSV/scraped), call enrichment APIs, store structured record.
2. **`tier-classifier`** semantic classification into T1-T4 + confidence + budget band + readiness. References signal taxonomy in `references/tiers.md`.
3. **`offer-generator`** given classified lead + matched proof, produce per-tier offer using templates in `assets/`, anchored to pricing benchmarks in `references/pricing.md`.
4. **`case-study-matcher`** semantic match against the tagged proof library.
5. **`deck-builder`** call Gamma (T3, Generate API) / Beautiful.ai (T4, .pptx-native) / 2Slides (REST + MCP) per tier.
6. **`outreach-writer`** produce style-compliant messages (no em dashes, "good fit / not a fit," genuine scarcity from the real 8-client cap).

### 9.2 Multi-agent orchestration in Claude Code

Use the Agent SDK `agents` parameter / Task tool to spawn subagents with isolated context for parallel work (enriching/classifying a batch of leads, running the T3 marketing team). Subagents write to a shared filesystem and return lightweight references (Anthropic's production pattern) to save lead-agent tokens. Define orchestrator behavior in CLAUDE.md.

**Model tiering:** Opus as orchestrator, Sonnet/Haiku as subagents. Cuts cost 40-60%.

### 9.3 The proof library (`./proof-library/`)

Each case = `{vertical, buyer-type/tier, pain, approach, quantified_result, architecture, tools, deal_size, proof_assets[]}`.

Lifecycle: raw materials (scope docs, metrics, screenshots, Looms) to Claude extraction to structured case to tagged to reusable in outreach + offers + decks.

**Backfill from your existing work first.** 30+ MVPs and ~$75k of AI automation = at minimum 6-10 tagged case studies. This is your single highest-leverage asset. Without it, offers and decks are generic.

---

## 10. Use Case Catalog (the "10 other problems" per tier)

### T1: local owner-operator
1. After-hours emergency triage and routing (home services)
2. Missed-call-to-text-back
3. Quote/estimate generation
4. No-show reduction via reminder sequences
5. Reputation/Google-review request automation
6. Intake-to-CRM with insurance verification (dental, medical)
7. Waitlist management
8. Local SEO + GBP review responder
9. Booking-recovery for cancellations
10. Post-service follow-up + upsell

### T2: mid-market SMB
1. P&C insurance renewal sequences (90/60/30-day, appetite-aware; recovers 5-8 hrs/producer/week)
2. FNOL/claims intake with AMS write-back (EZLynx, Applied Epic, AMS360)
3. Commercial lease and document abstraction (3-5 hrs/lease to minutes)
4. Real-estate speed-to-lead + database reactivation
5. CRM hygiene and enrichment copilots
6. RFP/proposal generation
7. Prospect research-and-outreach systems
8. Healthcare scheduling + intake
9. Legal contract intake + redline triage
10. Multi-location ops reporting + anomaly alerts

### T3: D2C / scaling SaaS
1. **Post-purchase retention/replenishment flows (highest ROI)**
2. Support agent swarms (Gorgias/Zendesk-integrated, returns/WISMO)
3. Inventory/supply intelligence (dead-stock prevention)
4. Content production pipelines
5. AEO/GEO content for AI search
6. Paid-ads creative variant generation + Advantage+ signal feeding
7. Conversational WhatsApp/SMS commerce
8. SaaS prototype-to-production rebuilds (your differentiated wedge)
9. Founding-engineer-replacement systems (T3 SaaS who lost their first hire)
10. Onboarding + activation flows for self-serve SaaS

### T4: enterprise
1. Pitch-deck-via-discussion agents
2. SOP/knowledge management agents
3. Contract/compliance review agents
4. Financial close/reconciliation agents
5. Internal IT/HR helpdesk deflection
6. Sales-ops research agents
7. Document processing pipelines
8. RFP-response systems
9. Tier-1/2 support automation
10. Procurement/spend analytics

---

## 11. Learning Layer (carried from v4)

- **Outcome capture:** every close, loss, proposal, objection, reply logged + attributed.
- **Automatic updates:** conversion and velocity data rewrite the ICP, re-rank offers, retire weak sequences, propose price/positioning changes (human-approved).
- **External-prediction grading:** compares what External Intelligence predicted (e.g., "insurance demand up 27%") against realized closes, re-weights each source. Predictive sources gain influence; noisy ones lose it.
- **Experiment discipline:** changes gated behind minimum sample sizes so the system doesn't overfit to a handful of deals.

---

## 12. Build Roadmap (resequenced for v5)

| Phase | Weeks | Build | Why now |
|---|---|---|---|
| **0. Proof library + skills** | 1-2 | Backfill 6-10 tagged case studies. Stand up the six skill files. | Without proof + skills, every later step is generic. Highest leverage. |
| **A. External Intelligence MVP** | 3-6 | Market + Competitor daily jobs. Weekly Revenue Intelligence Report. Opportunity Intelligence v1. | Cheapest, highest leverage. Reprioritizes offers and finds higher-ACV niches before any outreach spend. |
| **B. Tier classifier + lead engine** | 6-10 | Tier-classifier skill. Multi-platform sourcing wired to YC + Crunchbase + LinkedIn Sales Nav + Reddit. Budget detection. Buying-Signal Agent wired to Hiring/Funding Intelligence. | Turns market signals into ranked, tier-typed, capacity-aware leads. |
| **C. Outreach upgrades** | 10-14 | Website personalization, prototype/Loom teasers, social-trigger outreach. Reddit + Twitter as first-class channels. Tiered motion playbooks. | Now aimed at the offers Opportunity Intelligence selected, with non-saturated angles. |
| **D. Sales Intelligence** | 14-20 | Call Coach, Proposal Generator (benchmarked pricing), Deal Scoring. Per-tier deck builder (Gamma + Beautiful.ai + 2Slides). | Converts more meetings, keeps pricing competitive, margin intact. |
| **E. Delivery + Learning loops** | 20-26 | Delivery Intelligence, capacity-linked onboarding throttle, external-prediction grading. | Makes delivery repeatable, starts compounding every outcome. |

---

## 13. Productization

Offer Intelligence flags bespoke offers to productize so delivery capacity rises. The discipline: do not productize before 3-4 shipments of the same workflow.

- **Score productizability:** which workflow has shipped enough times, in one vertical, with stable scope, to template.
- **Freeze scope:** lock the templated workflow so delivery effort drops and the offer-generator switches from bespoke to templated mode.
- **Levels:** L1 (lightly templated, still mostly bespoke), L2 (productized core with per-client config), L3 (near-product, self-serve or light-touch onboarding).
- **Effect on capacity:** productization offload raises the concurrent-client ceiling beyond the 2-engineer x delivery-multiplier baseline.

---

## 14. Anti-Patterns (do not do these)

- **Selling a standalone Tier 1 voice agent at $2,500.** A $300 Vapi build wins. Bundle the front-desk workflow or skip T1.
- **Cold-DMing on Reddit.** Gets reported. Public comment first, they DM you.
- **Per-agent pricing for the T3 marketing team.** Invites "why 20 agents?" interrogation. Price per outcome.
- **Hard ROI guarantees ("10x your marketing")** at T1-T3. They're filtered as red flags. Use soft outcome commitments tied to a real baseline.
- **Searching for leads before deciding the offer.** Inverts the canonical flow. Fills 8 scarce slots with the wrong clients.
- **Building literal 50-agent autonomous swarms.** Production data says they fail. Build orchestrator + 6-10 with human checkpoints.
- **Skipping the proof library backfill.** Every offer and deck stays generic. Highest-leverage first step.
- **Generic AI agency promo on Reddit** ("I help businesses with AI"). Downvoted on sight. Story-based, build-in-public, specific numbers.

---

## 15. Caveats

- Pricing sources skew toward agency self-promotion. Treat ranges as directional; your defensible floor depends on demonstrated ROI, not market averages.
- Voice agents and basic chatbots are compressing and will keep compressing. Never anchor MRR on commodity voice.
- Token economics matter at T3/T4. Multi-agent uses ~15x tokens; budget retainers at ~1.5x headline platform cost for TCO.
- T4 sales cycles are 1-3 months and can stall in security review even with a great POC. Don't plan MRR on a T4 close in a specific month.
- Reddit and cold outreach are saturated. Warm intros and inbound from genuine build-in-public content convert better than volume.
- Marketed agent counts in the industry are mostly role labels, not literal autonomous agents. Selling 20 roles is honest; promising 20 autonomous agents is not.

---

## Appendix A: Core Data Entities

| Entity | Key fields | Primarily feeds |
|---|---|---|
| MarketSignal | source, topic, direction, magnitude, timestamp | Opportunity, Learning |
| Competitor | services, offers, pricing, guarantees, positioning | Offer, Sales, Opportunity |
| Opportunity | offer x segment x tier, demand, competition, margin, capacity fit, rank | Offer, Weekly Report |
| Agency | services, capabilities, pricing, capacity, goals | Business, Offer, Sales |
| Lead/Contact | firmographics, technographics, signals, **tier**, **budget band**, **readiness**, matched offer | Lead, Outreach, Sales |
| Deal | stage, value, close probability, outcome, objections | Sales, Delivery, Learning |
| ProofCase | vertical, tier, pain, approach, quantified_result, architecture, tools, deal_size | Offer, Outreach, Deck |
| IntelReport | market/competitor/opportunity/threat summaries, week | Team, Learning |
| Outcome | won/lost, reason, velocity, vertical, predicted-vs-actual | Learning to all |

---

## Appendix B: Pricing Benchmarks (2026)

| Category | Build | Retainer | Source |
|---|---|---|---|
| Single-purpose agent | $1.5k-$5k | $300-$800/mo | The Crunch, June 2026 |
| Standard automation | $2.5k-$15k+ | $500-$5k/mo | DAN 2026 |
| Multi-agent / department | $15k-$100k | (build-led) | JADA Squad / DAN |
| Enterprise agentic | $5k-$250k+ | $2.5k-$15k/mo | AGIX 2026 |
| Custom agents | $75k-$300k | $1.5k-$8k/mo | Braincuber June 2026 |
| AI System Support Retainer | (n/a) | $2k-$8k/mo typical, $500 basic, $20k+ enterprise | Multiple 2026 sources |
| Voice agents (compressing) | (varies) | $99-$500/mo managed; $300-$2,500/mo production | Retell, Vapi, Aircall 2026 |

---

## Appendix C: Per-Tier Channel Stack (quick reference)

| Tier | Trigger | Pain surface | Enrich | Send | Deck |
|---|---|---|---|---|---|
| T1 | LinkedIn Jobs, Google Maps, Yelp | Local FB, Nextdoor | Apollo basic | DM + Loom | None (1-page) |
| T2 | LinkedIn Sales Nav, LinkedIn Jobs | LinkedIn content, Reddit | Apollo + Clay | Cold email + LinkedIn | Gamma lightweight |
| T3 | **YC + Crunchbase + PH** | **Reddit + Twitter + IH** | Clay + Apollo + BuiltWith | Cold email + Loom + Reddit inbound | Gamma (narrative) |
| T4 | Crunchbase + TechCrunch + Sales Nav | Press, LinkedIn exec posts | Clay + ZoomInfo + Sales Nav | Warm intro only | Beautiful.ai (.pptx) |

---

*End of specification: v5.0. Confidential.*
