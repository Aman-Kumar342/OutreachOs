# Revenue Intelligence Engine Spec v4

Source: `docs/Revenue-Intelligence-Engine-Spec-v4.docx`

AI Lead Generation &

Revenue Intelligence Engine

Complete System Specification — Dual-Intelligence Architecture

Document version 4.0  ·  June 2026  ·  Confidential

Supersedes v3.0. Adds an External Intelligence layer that continuously senses the market and competitors, and restructures the system into four tiers: External Intelligence, Internal Intelligence, Execution, and Learning.

The core idea of v4.0:

Internal intelligence tells you what your agency can sell. External intelligence tells you what the market wants. The highest-revenue opportunities live at the intersection.

# Contents

# 1.  Executive Summary

Version 3.0 organised the system around an internal intelligence stack — what the agency can sell, and to whom. It had one blind spot: the market itself. Most agencies operate on stale assumptions — “we sell AI Voice Agents” — while, over any given 60 days, competitors crowd in, prices fall 40%, buyers start asking for something new, and a different offer quietly starts converting three times better. The system should detect that before the team does.

Version 4.0 adds an External Intelligence layer of permanent background systems that sense the market and competitors daily, and restructures the whole engine into four tiers.

## The four-tier architecture

| Tier | Engines | What it does |
| --- | --- | --- |
| External Intelligence | Market · Competitor · Trend · Hiring · Funding | Sense what the market wants and what rivals are doing |
| Internal Intelligence | Business · Offer · Lead · Opportunity | Decide what we should sell, to whom, at what price |
| Execution | Outreach · Sales · Delivery | Win the deal and deliver the result |
| Learning | Feedback loops | Improve every layer above from real outcomes |

Where the money is: External Intelligence narrows the field to what the market is actively buying; Internal Intelligence narrows it to what the agency can profitably deliver. Opportunity Intelligence (§4.4) sits on the overlap and ranks what to sell next.

## Why external intelligence comes first

For an agency moving from $5k to $30k MRR, building Market and Competitor Intelligence returns more than adding another outreach channel. A better offer in the right, less-saturated market beats a 10% lift in email reply rate — and it is the most reliable way to raise average contract value enough to clear the eight-client ceiling identified in §8. The roadmap in §9 sequences these engines before any further outreach investment.

## Effort allocation

| Tier | Focus | v4.0 effort |
| --- | --- | --- |
| External Intelligence | Market, competitor, trend, hiring, funding sensing | 20% |
| Internal Intelligence | Business, offer, lead, opportunity | 40% |
| Execution | Outreach, sales, delivery | 30% |
| Learning & operations | Feedback loops, CRM, infrastructure | 10% |

# 2.  System Architecture

## Design principles

Sense continuously, decide at the intersection — External engines run as daily background jobs; Opportunity Intelligence converts what they see into ranked pushes.

Treat pricing as a live signal, not a fixed list — Competitor pricing flows into the pricing model, offer ranking, and proposal generation.

Speed-to-revenue is the optimisation target — Offers, opportunities, leads, and deals are ranked by expected cash and time-to-cash.

Capacity-aware by construction — Delivery capacity is a hard input to throttling, qualification, and which opportunities are even worth pursuing.

Closed-loop learning — Every outcome — and every external prediction — is graded and fed back.

Human-in-the-loop at high-stakes points — The system drafts and recommends; a human approves pricing, positioning, and messages to hot leads.

## Data flow

External Intelligence senses the market and writes signals into Opportunity Intelligence. Opportunity Intelligence intersects those signals with Business, Offer, and Lead Intelligence to rank what to sell, to whom, and at what price. Execution acts on that ranking; Delivery turns wins into new proof. The Learning Layer captures every outcome and grades every external prediction, updating all layers above.

# 3.  External Intelligence Layer

SENSE  ·  permanent daily background systems  ·  new in v4.0

These engines do not wait to be asked. Their job is to notice — before the team does — when demand moves, competitors crowd in, prices fall, or a new category appears. They feed Opportunity Intelligence and the Learning Layer.

## 3.1  Market Intelligence Engine

Daily jobs monitor the public surfaces where demand reveals itself, each answering a specific question.

| Source | Tracks | Question it answers |
| --- | --- | --- |
| LinkedIn | Viral automation posts, founders posting wins, hiring trends, operational complaints | What are businesses struggling with this month? |
| Reddit | Agency discussions; SMB, insurance, and healthcare pain points | What are people complaining about? |
| Product Hunt | New AI products; categories gaining traction | What solutions are entering the market? |
| G2 | Fastest-growing software categories; review trends | What tools are businesses adopting? |
| Crunchbase | Funding rounds, new startups, expansion signals | Who suddenly has money? |
| Job boards | LinkedIn Jobs, Indeed, Greenhouse — roles for manual work: support, claims reviewers, schedulers | Who is hiring for work we can automate? |

## 3.2  Competitor Intelligence Engine

Runs every day against direct and adjacent competitors.

Agency competitors — Services, offers, pricing, case studies, industries, guarantees, and positioning — answering “what are competitors selling, and how?”

AI startups — Y Combinator, Product Hunt, TechCrunch — “what are startups productising that agencies still do by hand?”

Outreach analysis — Capture competitor cold emails and store subject lines, hooks, offers, pricing, and guarantees — “which outreach angles are becoming common, and therefore losing their edge?”

## 3.3  Trend Intelligence Engine

Cross-source synthesis — Combines the signals above into named demand shifts — e.g. buyers moving from “voice agents” to “AI employees” — and flags categories that are rising or cooling.

Feeds offer creation — Emerging categories become candidate offers in Offer Intelligence before competitors saturate them.

## 3.4  Hiring Intelligence Engine

Demand from job postings — Aggregates job-board signals into automation-demand indicators by vertical and role (support, claims, scheduling).

Two altitudes, one feed — At market level it sizes demand; at company level the same postings feed the lead-level Buying-Signal Agent (§4.3.6).

## 3.5  Funding Intelligence Engine

Fresh budget detection — Tracks who just raised or expanded — new money is new buying capacity.

Routes to opportunity & leads — Feeds Opportunity Intelligence (where money is moving) and the lead-level Buying-Signal Agent.

## 3.6  Weekly Revenue Intelligence Report

the layer's primary output

The point is not to collect data; it is to decide. Each week the external and opportunity engines produce one report the team acts on, delivered through the notification system (§7).

| Market summary<br>Insurance automation demand ↑ 27%<br>Healthcare demand stable<br>Real-estate demand ↓ |
| --- |
| Competitor summary<br>7 competitors launched AI Voice Agent offers<br>Average voice-agent pricing fell from ~$3.0k to ~$2.2k |
| Opportunity summary<br>Claims Automation: demand ↑, competition moderate, pricing stable — recommended push |
| Threat summary<br>AI SDR agencies becoming saturated — lower priority |

Example only — populated from live external data. The numbers above mirror the kind of shift the engine is built to catch.

# 4.  Internal Intelligence Layer

DECIDE  ·  what the agency should sell, to whom, at what price

The internal stack from v3.0, now fed by the external layer. Business, Offer, and Lead Intelligence are retained in full; Opportunity Intelligence (§4.4) is new and sits at the intersection.

## 4.1  Business Intelligence

A structured, queryable model of the agency — the foundation every layer reads from.

Service catalogue & capability registry — Offered services (voice agents, support agents, claims automation, copilots, document processing, CRM automation) and the stack that builds them (Azure, OpenAI, Claude, LangGraph, Next.js, Python, Twilio).

Pricing & margin model — Per-service pricing (e.g. Voice Agent $5k/$2k; Claims Automation $10k/$3k), now benchmarked continuously against Competitor Intelligence pricing.

Proof & case-study library — Quantified, tagged wins (insurance 60% review reduction; HOA maintenance; healthcare scheduling), auto-populated by Delivery (§5.3).

Delivery capacity model — 2 engineers, max 8 clients, ~2 onboardings/month, with live utilisation exposed to the throttle (§8).

Financial goals — Current MRR $5k, target $30k, six-month timeline — the objective the whole system serves.

## 4.2  Offer Intelligence

Offer generation & scoring — Up to twenty ranked offers scored on ROI, ease of sale, delivery effort, competition, and margin.

Now externally informed — Demand and pricing from the external layer reshape the ranking — a cooling, price-eroding category is demoted automatically.

Lifecycle & productisation — Test → validate → scale → retire; flags bespoke offers to productise so delivery capacity rises.

## 4.3  Lead Intelligence

Retained from v3.0: ICP configuration and learning loop; multi-platform sourcing (Maps, LinkedIn, Apollo, Twitter/X, Clutch/G2/Crunchbase, search); the simple/complex query engine; multi-source enrichment with a decision-maker finder; the multi-signal gap engine with a pre-outreach live-scanner; expected-value scoring and Hot/Warm/Cold tiering; central storage, negative filters, competitor detection, and compliance tagging.

### 4.3.6  Buying-Signal Agent (wired to External Intelligence)

Lead-level intent — Recently hired an ops manager, raised funding, expanded, posted an AI job, changed CRM, or drew poor reviews — recency-weighted.

Shared feed with the market engines — Consumes the same raw postings and funding events that Hiring (§3.4) and Funding Intelligence (§3.5) aggregate at market level, so timing matches intent.

Budget detection — Classifies each lead into a payable band (~$2k / ~$5k / ~$10k per month) to set the qualification bar and proposal pricing.

## 4.4  Opportunity Intelligence

NEW  ·  the intersection engine

This is where external and internal intelligence meet. It scores every (offer × market segment) pair on live external demand, competitor density and pricing, internal capability and margin, and remaining delivery capacity — and returns a ranked list of pushes. It turns “the market wants X” plus “we can build X profitably” into “sell X to this segment, at this price, now.”

Inputs — External demand, competitor pricing/positioning, agency capabilities and margins, the offer portfolio, the live pipeline, and current capacity.

Output — Ranked opportunities that drive Offer Intelligence reprioritisation, ICP updates, and the Opportunity and Threat summaries of the Weekly Report.

Worked example — Voice agents — demand up, but competition up and pricing down ~40% → de-prioritise. Claims automation — demand up, competition moderate, pricing stable → push.

Relationship to v3.0: the lead-level Offer-Matching Engine (one lead → best offer) stays in Lead Intelligence. Opportunity Intelligence operates one level up — deciding which offer-and-segment combinations are worth pursuing at all.

# 5.  Execution Layer

EXECUTE  ·  win the deal and deliver the result

## 5.1  Outreach

Retained from v3.0: multi-channel sequences with conditional branching; gap-aware personalised messaging; proof-of-value engine; deliverability (warm-up, send-time, A/B, LinkedIn guardrails, opt-out, multi-language); cold-call prep and bulk operations.

Website Personalisation Agent — References the prospect's actual workflow, not a generic gap.

Prototype / Loom teasers — A 2-minute working prototype and personalised video audit for Hot leads — the biggest reply-rate levers.

Social-trigger outreach — Fires within hours of a Buying-Signal event, with angles informed by Competitor Outreach Analysis (§3.2) so messaging avoids saturated hooks.

Multi-dimensional personalisation — Composes pain, matched offer, closest case study, ROI, and a current industry trend into one message.

## 5.2  Sales Intelligence

Reply intelligence — Sentiment classification, AI reply drafting, and out-of-office/bounce handling (consolidated from v3.0).

Call Coach — Likely objections, winning angles, questions, and close strategy from the objection library.

Proposal Generator — Scope, timeline, ROI, and pricing — now benchmarked against live competitor pricing and guarantees so proposals stay competitive without undercutting margin.

Deal Scoring — Live close-probability so the team focuses on winnable, capacity-fitting deals.

## 5.3  Delivery Intelligence

Auto delivery plan — Project plan, milestones, architecture, tasks, and risk register from the signed scope.

Capacity-linked onboarding — Each project consumes an onboarding slot; the throttle reacts immediately.

Case-study generation — Writes a structured, quantified case study back to the proof library on every win.

# 6.  Learning Layer

LEARN  ·  improve every layer from real outcomes

Outcome capture — Every close, loss, proposal, objection, and reply is logged and attributed.

Automatic updates — Conversion and velocity data rewrite the ICP, re-rank offers, retire weak sequences, and propose price/positioning changes (human-approved).

External-prediction grading — Compares what External Intelligence predicted (e.g. “insurance demand ↑ 27%”) against realised closes, then re-weights each source. Sources that predict revenue gain influence; noisy ones lose it.

Experiment discipline — Changes are gated behind minimum sample sizes so the system does not overfit to a handful of deals.

# 7.  Cross-Cutting Systems

The operational backbone shared by every layer, retained from v3.0 and extended for external data.

Unified CRM & pipeline — Single-pane dashboard, full lead records, timestamped pipeline stages, full-text search.

Email integration & follow-up — Gmail/Outlook connectors, reply parsing, multi-account rotation, contextually varied automated follow-ups.

External-data ingestion [new] — Connectors and storage for the daily market/competitor jobs, with source-health and data-freshness monitoring so decisions never run on stale feeds.

Reporting & analytics — Funnel, gap, offer, and expected-value reporting; capacity-utilisation dashboards; automated distribution of the Weekly Revenue Intelligence Report.

Team, integrations & infrastructure — RBAC (Admin/Operator/Closer), scheduler and call-recording integrations, webhooks/Zapier, audit trail, backup & recovery, rate-limit management, and retry-with-backoff error handling.

Compliance engine — GDPR, CAN-SPAM, and CASL enforced on every outreach action.

# 8.  Capacity-Aware Economics

The goal is $30k MRR within six months; the constraint is eight active clients and two onboardings per month. Those facts are in tension, and the system surfaces it rather than hiding it behind lead volume.

| Path to $30k MRR | Clients | Avg MRR/client | Total MRR | Fit |
| --- | --- | --- | --- | --- |
| A — current pricing, full cap | 8 | $3,000 | $24,000 | Short |
| B — raise ACV (price / scope up) | 8 | $3,750 | $30,000 | Within cap |
| C — raise the cap (hire a 3rd engineer) | 10 | $3,000 | $30,000 | Needs hire |

External Intelligence is the practical lever for Path B. The voice-agent market shows why: if competitor pricing has fallen from ~$3.0k to ~$2.2k, chasing it harder lowers ACV and widens the gap to $30k. The same engine points to claims automation — higher ROI, moderate competition, stable pricing — as the offer that lifts average contract value toward the ~$3,750/client that clears the eight-client ceiling. Finding higher-value, less-saturated niches is exactly what the external layer is for.

Dynamic qualification bar — As onboarding slots fill, minimum lead score, budget tier, and price floor all rise automatically.

Top-of-funnel throttle & WIP limits — Outreach volume is paced to deliverable demand; concurrent proposals and onboardings are capped.

# 9.  Build Roadmap & Sequencing

Because v3.0's lead-generation and outreach machinery is largely built, the fastest path to revenue is to add sensing and decision-making first — and explicitly to build Market and Competitor Intelligence before any further outreach investment. A better offer in the right market outperforms a marginal reply-rate gain.

| Phase | Weeks | Build | Why now |
| --- | --- | --- | --- |
| A | 1–4 | External Intelligence MVP (Market + Competitor daily jobs) + Weekly Revenue Intelligence Report + Opportunity Intelligence v1. | Cheapest, highest leverage; reprioritises offers and finds higher-ACV niches before any outreach spend. |
| B | 4–8 | Internal deepening: budget detection, Buying-Signal Agent wired to Hiring/Funding Intelligence, recomposed scoring. | Turns market signals into ranked, capacity-aware leads. |
| C | 8–12 | Outreach upgrades: website personalisation, prototype/Loom teasers, social-trigger outreach. | Now aimed at the offers Opportunity Intelligence selected, with non-saturated angles. |
| D | 12–18 | Sales Intelligence: Call Coach, Proposal Generator, Deal Scoring. | Converts more meetings; keeps pricing competitive and margin intact. |
| E | 18–22 | Delivery Intelligence + Learning loops (incl. external-prediction grading). | Makes delivery repeatable and starts compounding every outcome. |

Assumes the v3.0 lead-gen and outreach pipeline is functional. Ship value at the end of each phase; the intelligence layers compound, so earlier is better.

# 10.  Changelog — v3.0 to v4.0

Restructured into four tiers — External Intelligence, Internal Intelligence, Execution, and Learning.

Added the External Intelligence layer — Market, Competitor, Trend, Hiring, and Funding engines running as daily background jobs.

Added the Weekly Revenue Intelligence Report — Market, Competitor, Opportunity, and Threat summaries — the external layer's primary output.

Added Opportunity Intelligence — An intersection engine that ranks offer-and-segment opportunities; absorbs the v3.0 Offer-Matching Engine at market level.

Wired external signals through the stack — Competitor pricing into Business/Offer/Sales; Hiring and Funding Intelligence into the Buying-Signal Agent.

Learning Layer now grades external predictions — Source weights adjust based on whether predictions translated into closes.

Re-sequenced the roadmap — Market and Competitor Intelligence are now built before any further outreach investment.

All v3.0 content is retained; nothing was removed.

# Appendix A — Core Data Entities

| Entity | Key fields | Primarily feeds |
| --- | --- | --- |
| MarketSignal | source, topic, direction, magnitude, timestamp | Opportunity Intelligence, Learning |
| Competitor | services, offers, pricing, guarantees, positioning | Offer, Sales, Opportunity |
| Opportunity | offer × segment, demand, competition, margin, capacity fit, rank | Offer Intelligence, Weekly Report |
| Agency | services, capabilities, pricing, capacity, goals | Business, Offer, Sales, §8 |
| Lead / Contact | firmographics, gaps, signals, budget tier, matched offer | Lead, Outreach, Sales |
| Deal | stage, value, close probability, outcome, objections | Sales, Delivery, Learning |
| IntelReport | market/competitor/opportunity/threat summaries, week | Team, Learning |
| Outcome | won/lost, reason, velocity, vertical, predicted-vs-actual | Learning → all |

End of specification — v4.0.
