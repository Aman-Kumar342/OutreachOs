# Outreach OS: Master Build Plan

**Building the Revenue Intelligence Engine v5.0 on the canonical root project.**

> **Authoritative sources.** The current source of truth for *what is left and in what order* is **`docs/V5-GAP-ANALYSIS-AND-PLAN.md`** (with its machine-readable companion `state/v5-gap.json`). The product spec is **`docs/parsed/revenue-intelligence-engine-spec-v5.md`** (canonical) and the tier source of truth is **`docs/outreach/icp-and-tiers.md`** + **`state/tiers.json`**. This file is the staged build narrative. Where this file and the gap analysis differ, the gap analysis wins.

Source of truth for *how we build it*. Reads from four inputs and reconciles them:

| Input | Role |
| --- | --- |
| `docs/parsed/revenue-intelligence-engine-spec-v5.md` / `.json` | What to build (product spec: T1-T4 buyer tiers, staged path S1-S4, productization L1-L3, 6 runtime skills, proof library) |
| `docs/V5-GAP-ANALYSIS-AND-PLAN.md` + `state/v5-gap.json` | The authoritative gap + plan (what is done, what is missing, the sequence) |
| `docs/outreach/*` (13-doc playbook) + `docs/outreach/icp-and-tiers.md` | How outreach + tiering actually run (platform stack, tiered channels, ICP) |
| The repo (`app/`, `lib/`, `skills/`, `state/`, `scripts/`) | What already exists (the v5 data-model spine is locked and build-green) |

Document version 2.0 · 2026-06-15 · re-staged from v4 to v5. Supersedes the v4 A-E staging and points at the v5 gap analysis as authoritative.

---

## 0. The one-paragraph thesis

Internal intelligence tells us what we *can* sell. External intelligence tells us what the market *wants*. The money is the intersection, and **Opportunity Intelligence** is the engine that ranks it. We are an AI agency on a **staged path: S1 $5k-$30k, then S2 $30k-$60k, S3 $60k-$100k, S4 $100k+**, over an honest **12-18 disciplined months** (not six). Capacity is **not a fixed cap** but a formula: `engineers x delivery_multiplier(3-4) x (1 + productization_offload)`. The lever at every stage is ACV first, then hire-on-signal, then productize. Every system we build either (a) finds higher-tier, less-saturated demand, (b) converts the selected opportunity faster, or (c) protects margin and capacity. Anything that does none of those three is out of scope until those three are done.

The build is **agent-operated first**: Claude-native runtime skills + Codex deterministic scripts + durable JSON state + human approval gates + a Next.js command center that renders state. We add a conventional API/DB only when JSON state becomes the bottleneck, not before.

---

## 1. What v5 changes about the foundations (read this first)

v5 keeps the v4 loop but reshapes four foundations underneath it. These are data-model shifts, not features to bolt on, which is why the spine came first and is now locked.

| # | v4 (the old framing) | v5 (what it is now) |
| --- | --- | --- |
| 1 | Fixed cap: `maxActiveClients: 8` | **Capacity formula:** `engineers x deliveryMultiplier(3-4) x (1 + productizationOffload)`. 8 was just the S1 value. |
| 2 | One goal: $30k in 6 months | **Four stages S1-S4:** $5k to $30k to $60k to $100k+ over 12-18 (target) to 24 months. |
| 3 | Flat offers; lead `tier` = Hot/Warm/Cold | **Buyer tiers T1-T4** (priced, sourced, sold differently) plus lead `readiness` = H/W/C as a *separate* axis, plus `budgetBand`. |
| 4 | (none) | **Productization layer L1/L2/L3**, a **proof library** (ProofCase entity), and **6 Claude-native runtime skills**. |

**The honest-timeline note is binding:** $100k MRR in six months from $5k is not real. The plan targets 12-18 disciplined months. We sequence ACV, then hire-on-signal, then productize, and we never skip a play.

### 1.1 Already built (do not rebuild)

The v5 data-model spine is locked and build-green. Do not modify it.

| Asset | Status |
| --- | --- |
| Canonical architecture (root project, state to `lib/db` to Next.js, Supabase-swappable) | Done |
| v5 data-model spine: `lib/db/types.ts` (BuyerTier T1-T4, ProductizationLevel, Stage, CapacityModel, HiringTrigger, TierDef, ProofCase, Productization, SourcePlatform; Lead with buyerTier + readiness + budgetBand + compliance; Opportunity with tier; Offer with targetBuyerTiers + productizationLevel) | Done (locked) |
| `lib/db/index.ts` async getters incl. getAgency, getStages, getHiringTriggers, getTierDefs, getProofCases, getProductization, getProductizationLevels, getSourcePlatforms | Done (locked) |
| State files: `system-state.json` (stages, capacityModel, hiringTriggers), `tiers.json`, `proof-library.json`, `productization.json`, `source-platforms.json`, v5-shape `leads.json`, `opportunities.json` (+tier), `offers.json` (+targetBuyerTiers) | Done |
| Hardened validator (`scripts/validate_state.py`): envelope, enforced approval gates, capacity consistency, confidence enums | Done (locked) |
| Command center: nav registers `/tiers /proof /productization /stages /capacity`; light-minimal design system + primitives | Done |
| 13-doc outreach playbook (`docs/outreach/*`) + `icp-and-tiers.md` (T1-T4 source of truth) | Done |
| 9 engine skills + orchestrator (honest multi-agent doctrine) | Done |

### 1.2 The gap (what v5 requires that we do not yet have)

Full detail in `docs/V5-GAP-ANALYSIS-AND-PLAN.md`. Headlines:

1. **v5 not yet parsed to `docs/parsed/`.** The canonical spec must land as `revenue-intelligence-engine-spec-v5.md/.json` (today `docs/parsed/` still holds v4).
2. **The 6 runtime skills are missing:** `lead-intake`, `tier-classifier`, `offer-generator`, `case-study-matcher`, `deck-builder`, `outreach-writer`. These turn Claude into the lead-typing + offer engine per spec section 9.
3. **Proof library not backfilled.** The ProofCase spine exists; it needs 6-10 cases extracted from prior work. This is v5's single highest-leverage asset.
4. **External Intelligence is snapshot, not running.** Daily Market + Competitor jobs and the YC directory source are not yet live; the Weekly Report is not generating from current state.
5. **Opportunity scoring is not tier-aware at runtime.** Scoring must become offer x segment x **tier** with a deterministic script.
6. **Execution runtime is thin.** Outreach send pipeline, deck builder, proposal generator, deal scoring, delivery plan generator, and prediction grading are described in docs/skills but have no runnable scripts.
7. **Capacity throttle must use the formula, not a fixed cap**, and learning grading must run behind a sample-size gate.

### 1.3 Design rule for closing the gap

Every phase below ends with **state written, validated, rendered, and (where high-stakes) gated behind approval.** A feature is not "done" until the command center shows it and the validator passes. No feature lives only in a TS constant. Human-approval gates stay enforced throughout.

---

## 2. Build philosophy (non-negotiable)

Binding on every phase:

- **State is the source of truth.** No business decision lives in chat or a TS literal. It lives in `state/*.json` with the common envelope (`sourceAgent`, `confidence`, `createdAt`, `updatedAt`, `needsHumanApproval`).
- **Sense continuously, decide at the intersection.** External engines are background jobs; Opportunity Intelligence converts what they see into ranked pushes per offer x segment x tier.
- **Offer-first, never invert.** Decide the tier and offer focus first (do not blind-search), then run lead-first signal search *within* the chosen offer, and tailor per lead.
- **Speed-to-revenue is the optimisation target.** Rank offers, opportunities, leads, and deals by expected cash and time-to-cash.
- **Capacity-aware by the formula.** Delivery capacity is `engineers x deliveryMultiplier x (1 + productizationOffload)`, a hard input to throttling, qualification, and which opportunities are worth pursuing.
- **Closed-loop learning.** Every outcome and every external prediction is graded and fed back behind sample-size gates.
- **Human-in-the-loop at high-stakes points.** The system drafts and recommends; a human approves pricing, guarantees, positioning, public claims, and messages to hot leads.
- **Estimates are labelled as estimates.** Anything not measured from a real outcome carries `confidence` and is never presented as fact.
- **Voice rules.** No em dashes in copy. Outcome-led framing (problem plus outcome, never "we build X"). "good fit / not a fit". Real 8-client-at-S1 scarcity where it is true.

---

## 3. Target architecture

### 3.1 The four layers, now tier- and stage-aware

```
                          +---------------------------------------------------------+
   SENSE (20%)            |  EXTERNAL INTELLIGENCE                                  |
   daily background       |  Market . Competitor . Trend . Hiring . Funding . YC    |
                          |  writes: market-signals.json, competitors.json, trends  |
                          +-------------------------+-------------------------------+
                                                    | signals + pricing
                          +-------------------------v-------------------------------+
   DECIDE (40%)           |  INTERNAL INTELLIGENCE                                  |
   the money is here      |  Business . Offer . Lead . OPPORTUNITY (intersection)   |
                          |  tier-aware: offer x segment x TIER (T1-T4)             |
                          |  writes: opportunities.json, offers.json, leads.json    |
                          +-------------------------+-------------------------------+
                                                    | ranked pushes + typed leads
                          +-------------------------v-------------------------------+
   EXECUTE (30%)          |  EXECUTION                                              |
   win + deliver          |  Outreach . Sales . Delivery                            |
                          |  tiered motion + decks + proposals + delivery plans     |
                          |  writes: leads.json (stage), deals.json, approvals      |
                          +-------------------------+-------------------------------+
                                                    | outcomes + shipments
                          +-------------------------v-------------------------------+
   LEARN (10%)            |  LEARNING                                               |
   grade + reweight       |  Outcome capture . Prediction grading . Productization  |
                          |  writes: learning-log.json, proof-library.json, weights |
                          +---------------------------------------------------------+
   Cross-cutting: tiers . proof library . productization . approvals . compliance .
   capacity formula throttle . stages + hiring triggers
```

The 9 engine skills handle the layers; the 6 runtime skills (section 9 of the spec) turn each typed lead into a matched offer, proof, deck, and message. Both share `state/`.

### 3.2 Where the leverage is (effort split from v5)

Hold the v5 split: **20% External . 40% Internal . 30% Execution . 10% Learning.** Most remaining debt is in Internal (tiers, classifier, capacity formula) and the runtime skills + proof library, which is exactly where v5 says the leverage is.

---

## 4. State schema contract (the spine)

The v5 spine is locked in `lib/db/types.ts` and the `state/*.json` files. Read shapes from the types and getters; do not redefine them here. The entities the build operates on:

| File | Entity | v5 additions over v4 | Status |
| --- | --- | --- | --- |
| `state/system-state.json` | Agency + goals + capacity + approvalPolicy | `stages[S1..S4]`, `currentStage`, `capacityModel{engineers, deliveryMultiplier, productizationOffload, capacityCeiling}`, `hiringTriggers[]` | Done |
| `state/tiers.json` | TierDef[] | The T1-T4 taxonomy as data (firmographic, technographic, readiness, priceBand, engWeeks, motion, roleByStage) | Done |
| `state/leads.json` | Lead[] | `tier` (T1-T4), `readiness` (H/W/C, was `tier`), `budgetBand`, firmographics, technographics, `productizable`, `compliance` | Done (shape) |
| `state/opportunities.json` | Opportunity[] | `tier` dimension (offer x segment x tier) | Done (shape) |
| `state/offers.json` | Offer[] | `targetBuyerTiers[]`, `productizationLevel`, ladderTier kept separate | Done (shape) |
| `state/proof-library.json` | ProofCase[] | vertical, tier, pain, approach, quantified_result, architecture, tools, deal_size, proof_assets | Spine done; backfill needed |
| `state/productization.json` | Productization | L1/L2/L3 candidates, chosen offer, scope-freeze, shipment count, retainer math | Done (seed) |
| `state/source-platforms.json` | SourcePlatform[] | platform role (trigger/pain/enrich/orchestrate/send), tier weighting, access/ToS, cost | Done |
| `state/system-state.json` hiringTriggers | HiringTrigger[] | trigger schedule (trailing MRR + signed pipeline + capacity load) | Done |
| `state/market-signals.json`, `competitors.json`, `trends.json` | External | add YC directory + Hiring/Funding as explicit sources | Producers needed |
| `state/intel-reports.json` | IntelReport[] | weekly report with graded predictions | Generator needed |
| `state/leads.json` / `deals.json` / `learning-log.json` | pipeline + outcomes | tier/readiness on leads; deal scoring; graded predictions | Populate per phase |
| `state/approvals.json` | Approval[] | enforced by validator | Done |
| `state/run-log.json`, `handoffs.md` | run records + handoff | append every run | Done |

**Validator (`scripts/validate_state.py`) is hardened and stage-aware.** It asserts the envelope on every record, that every `needsHumanApproval:true` record has a matching `approvals.json` entry, referential integrity (no opportunity references an absent offer/segment/tier), and capacity consistency against the formula and current stage. Do not edit it as part of this plan.

---

## 5. Phased build plan (v5)

Sequenced to the v5 roadmap and front-loaded with **Phase 0 + 0b** (model reconciliation and the runtime core) because the four foundation shifts and the conflicts block clean work on everything else. The spine work in Phase 0 is largely done; what remains is the runtime, the producers, and the proof backfill.

Each phase lists: **Goal . Build . Acceptance gate . Approval gate . What it unlocks.** Ship value at the end of every phase.

---

### PHASE 0: Reconcile the model to v5 (mostly done)
**~1 week . status: spine LOCKED, residual tasks remain**

**Goal:** the spine is v5-shaped so every later phase builds on correct foundations.

**Build**
1. Parse v5 as canonical to `docs/parsed/revenue-intelligence-engine-spec-v5.md/.json`; point `AGENTS.md` first-read at it.
2. Stages + capacity formula in `system-state.json` (done): `stages[S1..S4]`, `currentStage:"S1"`, `capacityModel{engineers:2, deliveryMultiplier:3.5, productizationOffload:0, capacityCeiling}`, `hiringTriggers`.
3. Lead model fixed (done in types): `readiness` (H/W/C), `tier` (T1-T4), `budgetBand`, firmographics, technographics, `productizable`, `compliance`.
4. Opportunity x tier and offer disambiguation (`targetBuyerTiers`, `productizationLevel`) (done in types).
5. New state files seeded (done): `proof-library.json`, `productization.json`, `tiers.json`, `source-platforms.json`, hiring triggers in `system-state.json`.
6. Reconcile the flow framing in `docs/outreach/README.md`: decide offer/tier focus first, then lead-first within it.

**Acceptance gate**
- [ ] `npm run verify` green; leads UI shows Tier + Readiness; capacity page shows the formula + S1.
- [ ] v5 parsed to `docs/parsed/`; no conflict from the gap analysis section 1 remains.

**Unlocks:** correct foundations for every phase below.

---

### PHASE 0b: Proof library + the 6 runtime skills (highest leverage)
**status: NOW**

**Goal:** turn Claude into the lead-typing and offer engine, backed by quantified proof.

**Build**
1. **Backfill the proof library.** 6-10 ProofCase records from prior MVP/agency work into `proof-library.json` and `./proof-library/`, each with vertical, tier, pain, approach, quantified result, architecture, tools, deal size, and proof assets.
2. **Stand up the 6 Claude-native runtime skills**, each with SKILL.md + `references/` + `scripts/` + `assets/`, plus `.claude/agents` wrappers:
   - `lead-intake`: normalize a raw lead (form/DM/CSV/scraped), call enrichment, store a structured record.
   - `tier-classifier`: semantic T1-T4 + confidence + budget band + readiness; references `tiers.json` and `icp-and-tiers.md`.
   - `offer-generator`: per-tier offer from the classified lead + matched proof; bespoke and templated (productized) modes.
   - `case-study-matcher`: semantic match against the proof library.
   - `deck-builder`: Gamma (T3) / Beautiful.ai (T4) / 2Slides per tier.
   - `outreach-writer`: style-compliant messages (no em dashes, good-fit/not-a-fit, real scarcity); references the outreach playbook.

**Acceptance gate**
- [ ] A sample raw lead runs intake to tier-classify to matched proof to generated offer to drafted message, all from skills, written to state, approval-gated.

**Unlocks:** the runtime core; the proof library that every later proposal, deck, and message draws from.

---

### PHASE A: External Intelligence MVP + Weekly Report + Opportunity v1 (tier-aware)
**weeks 3-6**

**Goal:** the system senses the market daily (incl. the YC directory), ranks (offer x segment x **tier**) opportunities deterministically, and produces one Weekly Revenue Intelligence Report. This reprioritises offers and surfaces higher-tier demand before outreach spend.

**Build**
1. Market + Competitor daily jobs writing `market-signals.json`, `competitors.json`, `trends.json` with envelope, magnitude, freshness, and predicted impact. Add YC directory + Hiring/Funding as explicit sources. (Assisted/manual sourcing now; live connectors only after access + ToS confirmed.)
2. Deterministic opportunity scorer `scripts/score_opportunities.py`: inputs = external demand, competitor density/pricing, agency capability/margin, capacity formula. Output = `opportunities.json` with the score and `recommendedAction`, ranked by offer x segment x tier.
3. Weekly Report generator `scripts/build_weekly_report.py` to `intel-reports.json` (Market / Competitor / Opportunity / Threat summaries + the week's predictions for later grading). Render as a command-center view.
4. Approvals: pricing/positioning recommendations from the scorer land in `approvals.json` as `pending`.

**Acceptance gate**
- [ ] Current-week IntelReport from state with all four summaries and at least one measurable prediction.
- [ ] Opportunities ranked by offer x segment x tier; the worked example reproduces (claims automation push, voice de-prioritise) **per tier**.

**Approval gate:** every pricing/positioning recommendation is `pending` (none auto-applied).

**Unlocks:** External Intelligence, Opportunity Intelligence (tier-aware), Proprietary Data begins accumulating.

---

### PHASE B: Tier classifier + lead engine
**weeks 6-10**

**Goal:** turn market movement into ranked, capacity-aware, **typed** leads.

**Build**
1. Wire sourcing to YC + Crunchbase + LinkedIn Sales Nav + Reddit (sanctioned/assisted access), enrichment (one DB + one finder + Clay), buying-signal agent on hiring/funding.
2. Offer Intelligence `scripts/score_offers.py`: demand, saturation, margin, close-rate, capacity to compound; lifecycle test -> validate -> scale -> retire; flag bespoke offers to productise; cooling/price-eroding categories auto-demote.
3. Leads land `tier` (T1-T4) + `budgetBand` + `readiness` (H/W/C) + `compliance`, with firmographics, technographics, gaps, signals, matched offer, expected value, `productizable`.
4. Recomposed opportunity scoring: feed live pipeline + lead supply back into `score_opportunities.py` so rank reflects real, reachable demand per tier.

**Acceptance gate**
- [ ] Leads sourced for the #1 opportunity carry full classifier output; validator enforces tier/readiness/compliance.
- [ ] Offer ranking demotes a category when its competitor price band falls; opportunity rank shifts when a segment's lead supply is zero vs. healthy.

**Approval gate:** any Hot lead that will receive outreach is flagged for the Phase C flow; budget-band price floors are recommendations, not auto-sends.

**Unlocks:** Capacity-Aware Pricing, Signal-Based Outreach (signals ready), Competitor Pricing (offer demotion).

---

### PHASE C: Outreach upgrades aimed at the selected offers
**weeks 10-14**

**Goal:** now, and only now, invest in outreach, aimed at the offers Opportunity Intelligence selected, with **tiered motion** and angles that avoid saturated hooks.

**Build**
1. `outreach-writer` runtime + tiered motion playbooks (channel weighting per tier from `docs/outreach/*`), Reddit/Twitter first-class. Every send to a hot lead is human-approved (`approvals.json`, kind=`outreach`).
2. Social-trigger outreach firing within hours of a buying-signal event; angle informed by saturated-hook avoidance.
3. Reply-rate levers: website personalisation referencing the prospect's real workflow + a 2-minute prototype or personalised Loom for Hot leads.
4. Deliverability + compliance: warm-up, send-time, A/B, LinkedIn guardrails, opt-out, multi-language; GDPR / CAN-SPAM / CASL enforced on every action.

**Acceptance gate**
- [ ] No outreach record reaches `sent` without an `approved` approval entry (validator-enforced).
- [ ] Each message cites a specific researched signal/trigger, not a generic gap; compliance tag and opt-out path present on every action.

**Approval gate:** outreach send = `human_required`, enforced.

**Unlocks:** Signal-Based Outreach (live), Category Creation (positioning enters messaging).

---

### PHASE D: Sales Intelligence: Call Coach + Proposal + Decks + Deal Scoring
**weeks 14-20**

**Goal:** convert more meetings while keeping pricing competitive and margin intact, with **per-tier decks**.

**Build**
1. Reply intelligence: sentiment classification, AI reply drafting, OOO/bounce handling.
2. Call Coach: likely objections, winning angles, questions, close strategy from an objection library.
3. Proposal Generator `scripts/build_proposal.py`: scope + timeline + ROI + pricing, benchmarked against live competitor pricing/guarantees so proposals stay competitive without undercutting margin. Proposal send = `human_required`.
4. `deck-builder`: Gamma (T3) / Beautiful.ai (T4) / 2Slides per tier.
5. Deal Scoring `scripts/score_deals.py`: live close-probability in `deals.json`; focus on winnable, capacity-fitting deals.

**Acceptance gate**
- [ ] Proposal pricing never drops below the relevant tier price floor without an approved pricing exception.
- [ ] Deal close-probability is reproducible from inputs; pipeline ranks by expected cash x close-prob; per-tier deck generates.

**Approval gate:** pricing, guarantees, proposal send = `human_required`, enforced.

**Unlocks:** Competitor Pricing (full), Embedded Retainer (offer ladder in proposals).

---

### PHASE E: Delivery Intelligence + Learning loops
**weeks 20-26**

**Goal:** make delivery repeatable and start compounding every outcome on the capacity **formula**.

**Build**
1. Auto delivery plan `scripts/build_delivery_plan.py`: project plan, milestones, architecture, tasks, risk register from signed scope. **Each project consumes capacity per the formula** (not a fixed slot): as load rises, min lead score, tier bar, and price floor rise automatically.
2. Case-study writeback: every win writes a structured, quantified ProofCase to `proof-library.json`, auto-tagged, feeding future outreach and proof matching.
3. Outcome capture: every close, loss, proposal, objection, reply logged and attributed in `learning-log.json`.
4. Automatic updates (human-approved): conversion + velocity rewrite the ICP, re-rank offers, retire weak sequences, propose price/positioning changes.
5. External-prediction grading `scripts/grade_predictions.py`: compares `intel-reports.json` predictions against realized closes, then re-weights each source/platform/phrase. Sources that predict revenue gain weight; noisy ones lose it.
6. Experiment discipline: changes gated behind minimum sample sizes so the system does not overfit to a handful of deals.

**Acceptance gate**
- [ ] A win consumes capacity per the formula, writes a ProofCase, and grades the predictions that sourced it.
- [ ] `grade_predictions.py` produces source-weight deltas tied to at least the minimum sample size; under-sampled sources are left unchanged with a note.
- [ ] ICP/offer/price changes from learning land in `approvals.json` as `pending`, never auto-applied.

**Approval gate:** all learning-driven price/positioning changes = `human_required`.

**Unlocks:** Learning Loop, Outcome-Based Proof, Multi-Agent Delivery, full Proprietary Data flywheel.

---

### STAGE 2-4: business-led growth (months 6-24)
**status: gated by trailing MRR + signed pipeline + productization-readiness, not a calendar**

These run only when the stage and hiring triggers in `system-state.json` clear. They are surfaced in state, not auto-fired.

- **S2 ($30k-$60k, 3-4 engineers + part-time PM, mix 4xT2/3xT3/1xT4):** team scaffolding + hiring triggers checked from state; land one enterprise anchor; begin enterprise readiness (SOC2-lite, security questionnaire library, Beautiful.ai enterprise template). Begin **Productization L1**: freeze the most-shipped T2 workflow; switch `offer-generator` to templated mode.
- **S3 ($60k-$100k, 5-7 engineers + sales + ops, mix 3xT2/4xT3/2xT4 + productized retainer):** separate sales from delivery; enterprise pod; advance **Productization L1 to L2** (canned onboarding deck, monthly report template, fixed monitoring stack) after 6+ months of L1.
- **S4 ($100k+, 7-10 + GTM team, T3/T4 anchors + productized arm):** CS function; product arm; multi-vertical; partnership channel. **Productization L3** (self-serve, multi-tenant) only after L2 retention proves above 80% at 12 months. Revenue decouples from headcount.

**Productization gate:** do not productize a workflow before 3-4 shipments of the same workflow. Today `state/productization.json` marks the Insurance Renewal Engine (T2, 4 shipments, low variance) as the ready L2 candidate; the SaaS rebuild and D2C team stay watch/custom because of scope variance.

---

## 6. Frontend build plan (the command center)

The app answers the operator questions on every screen: *What changed in the market? What should we sell next, to which tier? Who should we contact? What needs approval? What capacity/margin risk exists at this stage? What did the system learn?* The nav already registers the v5 routes (`/tiers /proof /productization /stages /capacity`).

| View | Reads (getter) | Phase | Answers |
| --- | --- | --- | --- |
| **Overview** (home) | getAgency, intel-reports | A | What changed; headline metrics; capacity + stage |
| **Opportunities** | getOpportunities, getOffers | A/B | What to sell next, ranked by offer x segment x tier |
| **Tiers** | getTierDefs | 0/0b | The T1-T4 taxonomy: who, price, motion, role by stage |
| **Leads** | getLeads | B | Who to contact, with **Tier (T1-T4)** and **Readiness (H/W/C)** as separate columns + budget band |
| **Proof** | getProofCases | 0b | Quantified case studies the runtime matches against |
| **Productization** | getProductization, getProductizationLevels | 0b/S2+ | L1/L2/L3 candidates, shipment count, scope-freeze, retainer math |
| **Stages** | getStages, getHiringTriggers | 0 | S1-S4 targets, team, mix, lever; hiring triggers and status |
| **Capacity** | getAgency (capacityModel) | 0 | The **formula** + ceiling + current stage, not a fixed 8 |
| **Weekly Report** | intel-reports | A | Market / Competitor / Opportunity / Threat |
| **Approvals** | approvals | A | What needs a human now (pricing, sends, claims) |
| **Pipeline** | deals | D | Deals ranked by expected cash x close-prob |
| **Learning** | learning-log, source-weights | E | What the system learned; prediction accuracy |

Pages are server components (async, await the db getters). Interactive bits go in a `"use client"` subcomponent in the same route folder. Reuse the light-minimal design system and the `@/components/ui/primitives`; do not recreate them. Reference `app/(app)/page.tsx`, `app/(app)/offers/*`, and `app/(app)/leads/*` for the quality bar.

---

## 7. Scripts & automation plan

| Script | Phase | Job |
| --- | --- | --- |
| `validate_state.py` | exists (hardened, stage-aware) | Schema + referential + capacity-formula + approval checks; CI gate |
| `score_opportunities.py` | A | Deterministic offer x segment x **tier** ranking |
| `build_weekly_report.py` | A | Generate IntelReport from current state |
| `capacity.py` | A | Compute the capacity ceiling from the formula + stage |
| `score_offers.py` | B | Offer compound scoring + lifecycle flags |
| `extract_proofcase.py` | 0b | Assist backfilling ProofCase records |
| `score_deals.py` | D | Close-probability |
| `build_proposal.py` | D | Competitor-benchmarked proposal draft (to approval) |
| `build_delivery_plan.py` | E | Plan/milestones/risks from scope; consume capacity per formula |
| `grade_predictions.py` | E | Prediction-vs-actual to source/platform/phrase weights, behind a sample-size gate |

Deterministic transforms stay in Python scripts (Codex-owned). Lead-typing, offer/deck/message synthesis, and positioning critique stay with the 6 Claude-native runtime skills. Both share `state/`.

---

## 8. Capacity-aware economics (the constraint that shapes everything)

Capacity is a **formula**, not a ceiling: `capacityCeiling = engineers x deliveryMultiplier x (1 + productizationOffload)`. At S1 with 2 engineers and a 3.5 multiplier and zero offload that is roughly 7 concurrent deliveries, which is why "8 clients" was the right S1 number and the wrong long-run model. The lever changes by stage.

| Stage | MRR band | Team | Mix | Lever |
| --- | --- | --- | --- | --- |
| **S1** | $5k-$30k | 2 engineers | 1xT1, 3xT2, 2xT3 | Raise ACV |
| **S2** | $30k-$60k | 3-4 eng + part-time PM | 4xT2, 3xT3, 1xT4 | Hire on signal, land 1 enterprise anchor |
| **S3** | $60k-$100k | 5-7 eng + sales + ops | 3xT2, 4xT3, 2xT4 + productized retainer | Productize, separate sales from delivery |
| **S4** | $100k+ | 7-10 + GTM team | T3/T4 anchors + productized arm | Compound (product MRR off hours) |

External Intelligence is the ACV lever at S1: chasing the eroding voice-agent market lowers blended ACV; claims automation and T2/T3 systems raise it. The throttle enforces this on the formula: **as deliveries fill the ceiling, minimum lead score, tier bar, and price floor all rise automatically**, and outreach volume is paced to deliverable demand (WIP limits on concurrent proposals and onboardings). Hiring lifts `engineers`; productization lifts `productizationOffload`; both raise the ceiling, but only when their triggers clear.

---

## 9. Approval & compliance gates (binding)

From `system-state.json.approvalPolicy`, all `human_required`, all enforced by the hardened validator:

- **Pricing**: no proposal below the tier floor, no floor change, without approval.
- **Guarantees**: every guarantee structure approved before use.
- **Outreach send**: every send to a hot lead approved.
- **Proposal send**: every proposal approved.
- **Public claims**: every external/case-study claim approved.

**Compliance engine:** GDPR / CAN-SPAM / CASL enforced on every outreach action, with compliance tags on lead records and a working opt-out path. No outreach record reaches `sent` without both an approval and a compliance tag.

---

## 10. Risk register

| Risk | Likelihood | Mitigation |
| --- | --- | --- |
| Treating the staged path as a 6-month sprint to $100k | High | The honest 12-18 month timeline is binding; stages gate on trailing MRR + signed pipeline, not a calendar |
| Live external sourcing blocked by ToS/compliance | High | Assisted/manual sourcing now; connectors only after access + compliance confirmed |
| Productizing before the workflow is stable | High | No productization before 3-4 shipments; scope variance gates L1/L2/L3 (see `productization.json`) |
| Hiring on revenue dreams | Medium | Both trailing MRR and signed pipeline must clear the hire's loaded cost (hiring triggers in state) |
| Tier vs. readiness conflation regresses | Medium | Types separate `tier` (T1-T4) from `readiness` (H/W/C); validator enforces; leads UI shows both columns |
| Anchoring MRR on commodity voice | Medium | Never sell standalone voice; bundle it; cooling categories auto-demote in offer scoring |
| Over-promising agent counts | Medium | Sell "20 roles" honestly; never promise 20 autonomous agents |
| Estimates presented as facts | Medium | `confidence` on every record; reports label estimates |
| Learning overfits to few deals | Medium | Minimum-sample gating in `grade_predictions.py` |

---

## 11. Definition of done (system-level)

The Revenue Intelligence Engine v5.0 is "built" when:

1. v5 is parsed as canonical and the spine is locked and build-green (done).
2. The proof library holds 6-10 quantified ProofCases and the 6 runtime skills run a raw lead end to end (intake to tier to proof to offer to message), all written to state and approval-gated.
3. External engines write fresh, freshness-stamped signals (incl. YC) on an assisted daily cadence.
4. Opportunity Intelligence ranks offer x segment x **tier** deterministically and reproduces the worked example per tier.
5. A Weekly Revenue Intelligence Report generates from state with graded predictions.
6. Leads carry tier + readiness + budget band; outreach fires on signals; every send is approved + compliant.
7. Proposals are competitor-benchmarked and margin-protected; per-tier decks generate; deals are close-scored.
8. Wins consume capacity per the formula, write ProofCases, and the learning loop grades predictions and re-weights sources behind sample-size gates.
9. The command center renders all of it from `state/`, including Tiers, Proof, Productization, Stages, and Capacity, and `npm run verify` is green.

---

## 12. Immediate next 10 actions (start here)

1. Parse v5 to `docs/parsed/revenue-intelligence-engine-spec-v5.md/.json`; point `AGENTS.md` first-read at it.
2. Backfill `proof-library.json` + `./proof-library/` with 6-10 ProofCases from prior work.
3. Stand up the runtime core: `tier-classifier` + `offer-generator` + `case-study-matcher` skills (+ `.claude/agents` wrappers).
4. Add the remaining runtime skills: `lead-intake`, `deck-builder`, `outreach-writer`.
5. Build/confirm the Tiers, Proof, Productization, Stages, and Capacity views render from the getters.
6. Write `scripts/score_opportunities.py` (tier-aware); regenerate `opportunities.json`; reproduce the worked example per tier.
7. Write `scripts/capacity.py` (formula) and confirm the Capacity page shows formula + ceiling + S1.
8. Write `scripts/build_weekly_report.py`; produce the current week's IntelReport with at least one measurable prediction.
9. Reconcile the flow framing in `docs/outreach/README.md` (offer/tier focus first, then lead-first within it).
10. `npm run verify`; append a run record to `state/run-log.json`; add a handoff.

---

*This plan is the canonical staged build narrative for Outreach OS v5. It re-stages the prior v4 A-E plan and stays subordinate to `docs/V5-GAP-ANALYSIS-AND-PLAN.md` (+ `state/v5-gap.json`) for the authoritative gap and sequence, and to `docs/parsed/revenue-intelligence-engine-spec-v5.*` for product truth. Update `state/run-log.json` and the handoff whenever a phase gate is met.*
