# Revenue Intelligence Engine v5.0 — Gap Analysis & Plan of Action

How the current Outreach OS project maps to the v5.0 spec, every gap in state / skills / steps / features / frontend / scripts / docs, the conflicts to resolve, and a phased plan to complete it.

Version 1.0 · 2026-06-15 · maps `Revenue-Intelligence-Engine-v5.md` against the repo as built. Supersedes the v4 framing in `docs/MASTER-BUILD-PLAN.md` (which it absorbs and re-stages).

---

## 0. Headline: what v5 changes about the foundations

We built a solid v4-shaped system: state spine, hardened validator, a 15-route command center reading from `state/`, and a 13-doc outreach playbook. **v5 keeps all of that but changes four foundations underneath it.** These are not features to bolt on; they reshape the data model, so they come first.

| # | v4 (what we built) | v5 (what it must become) | Blast radius |
|---|---|---|---|
| 1 | Fixed cap: `maxActiveClients: 8` | **Capacity formula:** `engineers × delivery_multiplier(3-4) × (1 + productization_offload)` | system-state, validator, capacity UI |
| 2 | One goal: $30k in 6 months | **Four stages S1-S4:** $5k→$30k→$60k→$100k+ over 18-24 mo | system-state, KPIs, capacity UI |
| 3 | Flat offers; lead `tier` = Hot/Warm/Cold | **Buyer tiers T1-T4** (priced/sourced/sold) + lead `readiness` = H/W/C as a *separate* axis | leads, opportunities, offers, types, validator, leads UI, signal-dictionaries |
| 4 | (none) | **Productization layer L1/L2/L3** + **proof library** (ProofCase) + **6 Claude-native runtime skills** | new skills, new state, new scripts, new UI |

**The honest-timeline note from v5 §0 is binding:** $100k MRR in 6 months from $5k is not real. The plan below targets 12-18 disciplined months. We sequence ACV → hire-on-signal → productize, and never skip a play.

---

## 1. Conflicts to resolve first (these block clean progress)

These are places where the repo and v5 actively disagree. Resolve them in Phase 0 before building on top.

| Conflict | Current repo | v5 requirement | Resolution |
|---|---|---|---|
| **Lead "tier" overloaded** | `lead.tier` = `Hot/Warm/Cold` | `tier` = buyer segment **T1-T4**; `readiness` = H/W/C is a *different* field; plus `budgetBand` | Rename: `lead.readiness` (H/W/C), add `lead.tier` (T1-T4), add `lead.budgetBand`. Update types, leads.json, leads UI, validator. |
| **Capacity is a ceiling** | `maxActiveClients: 8` (hard) | Capacity is a **formula** that scales with hiring + productization; 8 is just the S1 value | Add `capacityModel { engineers, deliveryMultiplier, productizationOffload }` + computed `capacityCeiling`; keep a soft current value. Validator becomes stage-aware. |
| **Single fixed goal** | `goals: { targetMrr: 30000, timelineMonths: 6 }` | Staged targets to $100k+ | Add `stages: [S1..S4]` with target, horizon, team, mix, lever; mark `currentStage`. |
| **Offer `tier` ≠ buyer tier** | `offer.tier` = ladder 0-4 | v5 tier = buyer T1-T4 | Disambiguate: keep `offer.ladderTier`, add `offer.targetBuyerTiers: ["T2","T3"]` and `offer.productizationLevel: none\|L1\|L2\|L3`. |
| **Flow framing** | Outreach README says **lead-first is MAIN** | v5 §0/§2/§14: **offer first, never invert** | Reconcile (not contradict): *decide the tier/offer focus first* (don't blind-search), *then* run lead-first signal search **within** the chosen offer, and tailor per lead. Edit README to this. |
| **Opportunity missing tier** | `offer × segment` | `offer × segment × tier` | Add `tier` to opportunity scoring + records. |

---

## 2. Gap matrix — STATE

Legend: ✅ aligned · ⚠️ partial / needs change · ❌ missing

| Entity / file | Status | What v5 needs that we lack |
|---|---|---|
| `system-state.json` | ⚠️ | `stages[]` (S1-S4), `currentStage`, `capacityModel{engineers,deliveryMultiplier,productizationOffload}`, `hiringTriggers`, $100k horizon. Today: fixed $30k goal + fixed cap. |
| `leads.json` | ⚠️ | `tier` (T1-T4), `readiness` (H/W/C, renamed from current `tier`), `budgetBand`, `firmographics`, `technographics`, `productizable` flag, `compliance` (still WARN-missing). |
| `opportunities.json` | ⚠️ | `tier` dimension (offer × segment × **tier**). |
| `offers.json` | ⚠️ | `targetBuyerTiers[]`, `productizationLevel`, saturation-hook avoidance, the v5 named-tier offers. |
| `competitors.json` | ✅ | Add outreach-hook capture per §4.2 (nice-to-have). |
| `market-signals.json` | ✅ | Add **YC directory** + Hiring/Funding as explicit sources (§4.1). |
| `trends.json` | ✅ | Aligned. |
| `intel-reports.json` | ✅ | Aligned (weekly report §4.4). |
| `learning-log.json` | ✅ | Aligned (§11); grading not yet *run*. |
| `source-weights.json` | ✅ | Aligned; extend to phrase-level + platform-level. |
| `sequences.json` | ✅ | Add tiered motion + channel per §7.2. |
| `approvals.json` | ✅ | Aligned (enforced by validator). |
| `signal-dictionaries.json` | ⚠️ | Only the production-rebuild offer. Need one dictionary per active offer/tier. |
| `agent-fleet.json` / `activity-feed.json` | ✅ | Aligned. |
| `economics.json` | ⚠️ | Today = 3 paths to $30k. v5 = staged math S1-S4 + capacity formula worked examples. |
| `kpis.json` | ⚠️ | Add stage, capacity-ceiling, blended-ACV, productization-offload KPIs. |
| **`proof-library.json`** + `./proof-library/` | ❌ | **ProofCase** entity (vertical, tier, pain, approach, quantified_result, architecture, tools, deal_size, proof_assets). Backfill 6-10 from existing work. v5's single highest-leverage asset. |
| **`productization.json`** | ❌ | L1/L2/L3 candidates, chosen offer, scope-freeze status, shipment count, retainer math. |
| **`tiers.json`** (or in system-state) | ❌ | The T1-T4 taxonomy as data (firmographic/technographic/buying-readiness/price/eng-weeks/motion) — today only in the `icp-and-tiers.md` doc. |
| **`hiring-plan.json`** | ❌ | Hiring trigger schedule (§3.5) as checkable state. |
| **`source-platforms.json`** | ❌ | The platform stack (§6) as data: role (trigger/pain/enrich/orchestrate/send), tier weighting, access/ToS, cost. Docs exist; state does not. |

---

## 3. Gap matrix — SKILLS

We have 9 **engine** skills (v4 layer-oriented). v5 §9 requires 6 **runtime** skills (operational, per-lead) that turn Claude into the lead-typing + offer engine. These are largely missing as discrete skills.

| Skill | Status | Note |
|---|---|---|
| `outreachos-orchestrator` | ✅ | Aligns with v5 §8 honest multi-agent (orchestrator + 6-10, single-threaded writes). Add model-tiering (Opus orchestrator, Sonnet/Haiku workers) + the "10-agent team" deliverable pattern. |
| `outreachos-state` | ✅ | Keep; extend record rules for new entities. |
| `outreachos-external-intelligence` | ⚠️ | Add YC directory source; wire daily-job cadence. |
| `outreachos-opportunity-intelligence` | ⚠️ | Add the **tier** dimension to scoring (offer × segment × tier). |
| `outreachos-lead-intelligence` | ⚠️ | Split out the **tier classifier**; add technographic enrichment + budgetBand + readiness. |
| `outreachos-outreach-sales` | ⚠️ | Add tiered motion (§7.2), Reddit/Twitter first-class, deck-builder handoff. |
| `outreachos-delivery-learning` | ⚠️ | Capacity throttle must use the **formula**, not fixed cap; add productization offload + case-study writeback to proof library. |
| `outreachos-frontend-product` | ✅ | Keep; extend for tier/stage/productization/proof views. |
| `outreachos-war-room-report` | ✅ | Keep. |
| **`lead-intake`** | ❌ | v5 §9.1.1 — normalize raw lead (form/DM/CSV/scraped), call enrichment, store structured record. |
| **`tier-classifier`** | ❌ | v5 §9.1.2 — semantic T1-T4 + confidence + budget band + readiness; references `tiers`. |
| **`offer-generator`** | ❌ | v5 §9.1.3 — per-tier offer from classified lead + matched proof; bespoke **and** templated (productized) modes. |
| **`case-study-matcher`** | ❌ | v5 §9.1.4 — semantic match against the proof library. |
| **`deck-builder`** | ❌ | v5 §9.1.5 — Gamma (T3) / Beautiful.ai (T4) / 2Slides per tier. |
| **`outreach-writer`** | ❌ | v5 §9.1.6 — style-compliant messages (no em dashes, good-fit/not-a-fit, real scarcity). Our outreach docs are the *reference*; the skill is the *runtime*. |
| **`productization`** | ❌ | v5 §13 — score productizability, freeze scope, switch offer-generator to templated mode. |

---

## 4. Gap matrix — STEPS (the canonical flow §2)

| Step | Built? | Gap |
|---|---|---|
| 1 Business info | ⚠️ | system-state exists but not staged / formula-based. |
| 2 Sense | ⚠️ | Skill + state exist; **not running** as daily jobs (snapshot data). YC source missing. |
| 3 Decide offer | ⚠️ | opportunities scored but **no tier dimension**, no deterministic scorer script, no offer-generator. |
| 4 Source leads | ❌ runtime | Docs (platform stack) are excellent; **no tier classifier, no enrichment wiring, no runnable sourcing pass**. |
| 5 Outreach | ⚠️ | Playbook docs done; **outreach-writer skill + send pipeline + approval write-back** missing. |
| 6 Sales | ❌ runtime | Skill describes call-coach/proposal/deal-scoring; **no scripts, no deck builder**. |
| 7 Delivery | ❌ runtime | Skill describes plan/case-study; **no delivery-plan generator, throttle is fixed-cap, no proof writeback**. |
| 8 Learn | ⚠️ | State + skill exist; **prediction grading not run**, no sample-size gate enforced. |

---

## 5. Gap matrix — FEATURES / FRONTEND / SCRIPTS / DOCS

**Features by v5 layer:** External ⚠️ (snapshot, +YC) · Internal ⚠️ (tiers, classifier, capacity formula) · Execution ⚠️→❌ (docs strong, runtime weak) · Learning ⚠️ (not run) · Multi-agent §8 ✅ framing / ⚠️ "10-agent team" build · Runtime §9 ❌ (6 skills + proof) · Productization §13 ❌.

**Frontend (29 routes exist).** v5 needs:
- `capacity` page: show **formula + stage**, not fixed 8. ⚠️
- `leads` page: add **Tier (T1-T4)** and **Readiness** columns (currently conflated). ⚠️
- `opportunities`: add **tier**. ⚠️
- New: **Tiers**, **Productization**, **Proof Library**, **Stages/Hiring** views. ❌
- (Content/YouTube/Video/GTM studio routes exist but are out of v5 scope — leave.)

**Scripts.** Have: `validate_state.py` (hardened), `build_war_room_pdf.py`. Missing deterministic runtime:
`score_opportunities.py` (tier-aware) · `tier_classify` (skill+script) · `score_offers.py` · `score_deals.py` · `build_proposal.py` · `build_delivery_plan.py` · `grade_predictions.py` · `capacity.py` (formula) · `extract_proofcase.py` (backfill).

**Docs.** ✅ Outreach playbook (13 docs, §6) · ✅ `icp-and-tiers.md` (the T1-T4 source of truth) · ✅ CLAUDE-skills-guide · ⚠️ MASTER-BUILD-PLAN is v4-staged → re-stage to v5 · ❌ v5 not parsed into `docs/parsed/` as canonical · ❌ productization + capacity-formula + stages not documented in `docs/`.

---

## 6. What is already RIGHT for v5 (don't rebuild)

- The **state→`lib/db`→Next.js** boundary (Supabase-swappable). ✅
- The **hardened validator** with enforced approval gates, capacity consistency, confidence enums. ✅ (extends cleanly to the new entities.)
- The **13-doc outreach playbook** — already matches v5 §6/§7 platform stack and tiered channel weighting, already em-dash-clean, already has `icp-and-tiers.md`. ✅ Strong head start on Steps 4-5.
- **signal-dictionaries.json** (phrase-level, learning-gradable) — exactly v5's "signal over keyword." ✅
- The **honest multi-agent doctrine** (orchestrator + few, single-threaded writes) already in the orchestrator skill + war-room. ✅ matches v5 §8.

---

## 7. Plan of Action

Sequenced to v5's roadmap (§12), but front-loaded with **Phase 0 (model reconciliation)** because the four foundation shifts (§0) and the conflicts (§1) block clean work on everything else. Each item lists files and an acceptance check. Human-approval gates stay enforced throughout.

### PHASE 0 — Reconcile the model to v5 (do first; ~1 week)
Make the spine v5-shaped so every later phase builds on correct foundations.
1. **Parse v5 as canonical** → `docs/parsed/revenue-intelligence-engine-spec-v5.md/.json`; update `AGENTS.md` first-read to v5.
2. **Stages + capacity formula** → `system-state.json`: add `stages[S1..S4]`, `currentStage:"S1"`, `capacityModel{engineers:2,deliveryMultiplier:3.5,productizationOffload:0}`, computed `capacityCeiling`, `hiringTriggers`. Update `economics.json`/`kpis.json`.
3. **Lead model fix** → rename `lead.tier`→`lead.readiness`; add `tier`(T1-T4), `budgetBand`, `firmographics`, `technographics`, `productizable`. Update `lib/db/types.ts`, `leads.json`, leads UI columns.
4. **Opportunity × tier** + **offer disambiguation** (`offer.targetBuyerTiers`, `offer.productizationLevel`).
5. **New state files** → `proof-library.json`, `productization.json`, `tiers.json`, `hiring-plan.json`, `source-platforms.json` (seed from the outreach docs + `icp-and-tiers.md`).
6. **Validator + capacity UI stage-aware**; reconcile the flow framing in `docs/outreach/README.md` (decide offer/tier focus → then lead-first within it).
- **Acceptance:** `npm run verify` green; leads UI shows Tier + Readiness; capacity page shows formula + S1; v5 parsed; no conflict from §1 remains.

### PHASE 0b — Proof library + the 6 runtime skills (v5 §12 "Phase 0"; highest leverage)
7. **Backfill proof library** → 6-10 ProofCase records from the 30+ MVPs / ~$75k work (`extract_proofcase.py` assist) into `proof-library.json` + `./proof-library/`.
8. **Stand up the 6 Claude-native skills** → `skills/lead-intake`, `tier-classifier`, `offer-generator`, `case-study-matcher`, `deck-builder`, `outreach-writer` (each: SKILL.md + `references/` + `scripts/` + `assets/`), plus `.claude/agents` wrappers. `tier-classifier` references `tiers.json`/`icp-and-tiers.md`; `outreach-writer` references the outreach playbook.
- **Acceptance:** a sample raw lead runs intake → tier-classify → matched proof → generated offer → drafted message, all from skills, written to state, approval-gated.

### PHASE A — External Intelligence MVP (v5 §12.A; weeks 3-6)
9. Market + Competitor daily jobs (+YC directory), Weekly Report generator, Opportunity Intelligence v1 **tier-aware** (`score_opportunities.py`). Reproduce the worked example (claims push, voice de-prioritize) **per tier**.
- **Acceptance:** current-week IntelReport from state; opportunities ranked by offer×segment×tier.

### PHASE B — Tier classifier + lead engine (v5 §12.B; weeks 6-10)
10. Wire sourcing to YC + Crunchbase + LinkedIn Sales Nav + Reddit (sanctioned/assisted access), enrichment (one DB + one finder + Clay), buying-signal agent on hiring/funding. Leads land tier + budgetBand + readiness + compliance.
- **Acceptance:** leads sourced for the #1 opportunity carry full classifier output; validator enforces tier/readiness/compliance.

### PHASE C — Outreach upgrades (v5 §12.C; weeks 10-14)
11. `outreach-writer` runtime + tiered motion playbooks + Reddit/Twitter first-class + Loom/prototype for Hot. Every send approval-gated + compliance-tagged.
- **Acceptance:** no send reaches `sent` without approval + compliance; messages cite a specific researched fact.

### PHASE D — Sales Intelligence + decks (v5 §12.D; weeks 14-20)
12. `score_deals.py`, `build_proposal.py` (competitor-benchmarked, margin floor), Call Coach, `deck-builder` (Gamma/Beautiful.ai/2Slides per tier).
- **Acceptance:** proposal never below floor without approved exception; per-tier deck generates.

### PHASE E — Delivery + Learning (v5 §12.E; weeks 20-26)
13. `build_delivery_plan.py`, capacity throttle on the **formula**, case-study writeback to proof library, `grade_predictions.py` with sample-size gate.
- **Acceptance:** a win consumes capacity per formula, writes a ProofCase, and grades the predictions that sourced it.

### STAGE 2-4 — (v5 §12 F-O; months 6-24, business-led)
14. **F** team scaffolding + hiring triggers checked from `hiring-plan.json`. **G** enterprise readiness (SOC2-lite, security questionnaire library, Beautiful.ai enterprise template). **H-I Productization L1→L2** (freeze the most-shipped T2 workflow; offer-generator templated mode; `productization.json`). **J** sales separation. **K** enterprise pod. **L** CS function. **M-O** product arm / multi-vertical / partnership.
- **Acceptance:** each gated by the §3.5 hiring triggers and §13 productization-readiness (3-4 shipments) checks, surfaced in state.

---

## 8. Effort allocation (v5 §1) and "do-first"

Hold v5's split: **20% External · 40% Internal · 30% Execution · 10% Learning.** Most current debt is in **Internal** (tiers, classifier, capacity formula) and the **runtime skills + proof library** — which is exactly where v5 says the leverage is.

**Do-first 10 (Phase 0 + 0b):**
1. Parse v5 → `docs/parsed/`; point `AGENTS.md` at it.
2. Add `stages` + `capacityModel` + `hiringTriggers` to `system-state.json`.
3. Fix lead model: `readiness` + `tier`(T1-T4) + `budgetBand` (+ types + UI).
4. Add `tier` to opportunities; disambiguate offer tiers.
5. Create `tiers.json` (from `icp-and-tiers.md`), `source-platforms.json` (from outreach docs).
6. Create `proof-library.json` + `./proof-library/`; backfill 6-10 ProofCases.
7. Create `productization.json` + `hiring-plan.json`.
8. Stand up `tier-classifier` + `offer-generator` + `case-study-matcher` skills (the runtime core).
9. Extend the validator + capacity UI to be stage/formula-aware; reconcile the flow framing.
10. `npm run verify`; append run-log + handoff; re-stage `MASTER-BUILD-PLAN.md` to v5.

---

## 9. Honest constraints carried from v5 (§3.6, §15)
- $100k in 6 months from $5k is not real. Plan = 12-18 disciplined months.
- Don't productize before 3-4 shipments of the same workflow.
- Don't hire on revenue dreams; both trailing MRR and signed pipeline must clear the hire's loaded cost.
- Never anchor MRR on commodity voice; bundle it.
- Sell "20 roles" honestly; never promise 20 autonomous agents.

*Companion machine-readable map: `state/v5-gap.json`. This plan supersedes the v4 staging in `docs/MASTER-BUILD-PLAN.md` and stays subordinate to `docs/parsed/revenue-intelligence-engine-spec-v5.*` for product truth.*
