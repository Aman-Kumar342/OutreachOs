export const meta = {
  name: 'leadgen-qualify',
  description: 'Qualify raw scout candidates into A/B/C tiers — the Claude multi-agent brain. Stage 1 Haiku triage (100%, routing only) → Stage 2 Opus deep-qualify (maybes only) → Stage 3 adversarial boundary + C-audit. Composite/tier computed deterministically. Pass candidates via args.',
  phases: [
    { title: 'Triage', detail: 'cheap Haiku routing over 100% of candidates (never finalizes a reject)' },
    { title: 'Qualify', detail: 'Opus deep-qualify the maybes (fan-out, agent-count capped)' },
    { title: 'Adversary', detail: 'demote weak A’s, audit a sample of rejects so nothing good is dropped' },
  ],
}

// ---- inputs (args) ----------------------------------------------------------
// args = { niche, candidates: [{candidateId,name,domain,sourceType,rawSignals[],newestSignalAt}],
//          icpRubric?: string, caps?: { maxCandidates, maxMaybes, maxSubagents } }
// The harness may deliver args as a JSON STRING — parse defensively so either form works.
const INPUT = typeof args === 'string' ? safeParse(args) : (args || {})
const niche = INPUT.niche || 'unspecified niche'
const rawCandidates = Array.isArray(INPUT.candidates) ? INPUT.candidates : []
const caps = INPUT.caps || {}
const MAX_CANDIDATES = caps.maxCandidates || 5000
const TRIAGE_BATCH = 40
const MAX_MAYBES = caps.maxMaybes || 1500
const DEEP_BATCH = 8
const MAX_SUBAGENTS = caps.maxSubagents || 40
const C_AUDIT_EVERY = 20 // deterministic sample: every Nth likely-C is re-checked (no Math.random in sandbox)

const ICP = INPUT.icpRubric || `ICP = founder / CTO of a SEED–SERIES A B2B SaaS (5–60 employees) with a LIVE product 3–6 months past MVP that is hitting production/scale pain and needs a multi-agent / AI build; deal size $10k+. SECONDARY: Head of Ops / COO / RevOps commissioning a multi-agent build to reclaim engineering time.
HIGH-VALUE signals: observed funding round; hiring a founding/AI/ML engineer; explicit build/production-rebuild pain; recent launch / YC batch / fresh repo; adopting agent frameworks (langgraph/crewai/autogen).
DISQUALIFIERS (reasoned, NOT substring): the company is itself an AI/automation agency or dev shop; a publisher/aggregator/news site; a pre-product side-project / learning-to-code / hobby; clearly enterprise-only with no SMB fit; obviously outside target geo (US / UK / Canada / Australia / Western Europe) when geo is determinable.`

const candidates = dedupeById(rawCandidates).slice(0, MAX_CANDIDATES)
log(`Qualifying ${candidates.length} candidates for "${niche}" (of ${rawCandidates.length} raw)`)

if (candidates.length === 0) {
  return { niche, counts: { A: 0, B: 0, C: 0 }, entries: [], note: 'no candidates' }
}

// ---- Stage 1: cheap Haiku triage (routing only, 100%) -----------------------
phase('Triage')
const TRIAGE_SCHEMA = {
  type: 'object', additionalProperties: false,
  properties: {
    routes: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false,
        properties: {
          candidateId: { type: 'string' },
          route: { type: 'string', enum: ['maybe', 'likely_c'] },
        },
        required: ['candidateId', 'route'],
      },
    },
  },
  required: ['routes'],
}

const triageBatches = chunk(candidates, TRIAGE_BATCH)
const triageResults = await parallel(triageBatches.map((batch, bi) => () =>
  agent(
    `Cheap triage for lead-gen. ${ICP}\n\nFor EACH candidate below, output a ROUTE — "maybe" if it is PLAUSIBLY the ICP (don't over-filter; borderline → maybe), or "likely_c" if it clearly is NOT (obvious agency/publisher/hobby/no-signal). This is a fast first pass — you are NOT finalizing a rejection, only narrowing. When unsure, choose "maybe".\n\nCANDIDATES (JSON):\n${JSON.stringify(batch.map(slim))}`,
    { label: `triage:${bi + 1}/${triageBatches.length}`, phase: 'Triage', model: 'haiku', effort: 'low', schema: TRIAGE_SCHEMA },
  ).then((r) => (r && r.routes) || [])
))

const routeById = new Map()
for (const routes of triageResults) for (const r of routes) routeById.set(r.candidateId, r.route)
let maybes = candidates.filter((c) => routeById.get(c.candidateId) === 'maybe')
let likelyC = candidates.filter((c) => routeById.get(c.candidateId) !== 'maybe')
log(`Triage: ${maybes.length} maybe, ${likelyC.length} likely-C`)

// Maybes dropped by the caps are recorded (not silently lost) — see the completeness backfill.
let deferredMaybes = []
if (maybes.length > MAX_MAYBES) {
  log(`Capping maybes ${maybes.length} → ${MAX_MAYBES} (${maybes.length - MAX_MAYBES} deferred → recorded as C/deferred)`)
  deferredMaybes = deferredMaybes.concat(maybes.slice(MAX_MAYBES))
  maybes = maybes.slice(0, MAX_MAYBES)
}

// ---- Stage 2: Opus deep-qualify (maybes only, agent-count capped) -----------
phase('Qualify')
const QUALIFY_SCHEMA = {
  type: 'object', additionalProperties: false,
  properties: {
    results: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false,
        properties: {
          candidateId: { type: 'string' },
          fit: { type: 'number', description: '0-100: firmographic + ICP fit' },
          intent: { type: 'number', description: '0-100: build/buy intent strength' },
          budget: { type: 'string', enum: ['observed', 'inferred', 'none'] },
          freshTiming: { type: 'boolean', description: 'a buying/stage signal within ~6 months' },
          disqualifierHit: { type: 'boolean' },
          disqualifierReason: { type: 'string' },
          fitReasons: { type: 'array', items: { type: 'string' } },
          intentReasons: { type: 'array', items: { type: 'string' } },
          gapToPromote: { type: 'string', description: 'the ONE proof that would make this an A-tier lead' },
        },
        required: ['candidateId', 'fit', 'intent', 'budget', 'freshTiming', 'disqualifierHit', 'fitReasons', 'intentReasons', 'gapToPromote'],
      },
    },
  },
  required: ['results'],
}

let deepBatches = chunk(maybes, DEEP_BATCH)
if (deepBatches.length > MAX_SUBAGENTS) {
  const kept = MAX_SUBAGENTS * DEEP_BATCH
  log(`Agent cap: ${deepBatches.length} batches → ${MAX_SUBAGENTS} (${maybes.length - kept} maybes deferred → recorded as C/deferred)`)
  deferredMaybes = deferredMaybes.concat(maybes.slice(kept))
  deepBatches = deepBatches.slice(0, MAX_SUBAGENTS)
}
const qualifyResults = await parallel(deepBatches.map((batch, bi) => () =>
  agent(
    `Deep lead qualification. ${ICP}\n\nFor EACH candidate, judge with real reasoning:\n- fit (0-100): is this genuinely the ICP company/persona?\n- intent (0-100): strength of build/buy intent from the signals.\n- budget: "observed" ONLY if there is a real funding round OR a founding/AI/ML hiring post; "inferred" if budget is merely plausible; "none" otherwise.\n- freshTiming: true if a buying/stage signal looks recent (~6 months).\n- disqualifierHit: REASON about it — true only if the company itself is an AI/automation agency, a publisher/aggregator, a hobby/pre-product side-project, or clearly out of geo/scope. A real SaaS that merely mentions "AI automation" is NOT disqualified.\n- gapToPromote: the single proof that would make this an A.\nGround every judgment in the candidate's actual signals; don't invent facts.\n\nCANDIDATES (JSON, with their raw scout signals):\n${JSON.stringify(batch.map(full))}`,
    { label: `qualify:${bi + 1}/${deepBatches.length}`, phase: 'Qualify', model: 'opus', effort: 'high', schema: QUALIFY_SCHEMA },
  ).then((r) => (r && r.results) || [])
))

const judged = new Map()
for (const results of qualifyResults) for (const j of results) judged.set(j.candidateId, j)

// Deterministic composite + tiering (computed in-script, not by the model).
const byId = new Map(candidates.map((c) => [c.candidateId, c]))
let entries = []
for (const [candidateId, j] of judged) {
  const c = byId.get(candidateId)
  if (!c) continue
  entries.push(buildEntry(c, j))
}

// ---- Stage 3: adversary — demote weak A's, audit a sample of rejects --------
phase('Adversary')
const proposedA = entries.filter((e) => e.tier === 'A')
const boundaryB = entries.filter((e) => e.tier === 'B' && e.composite >= 73)
// Deterministic C-audit sample (every Nth likely-C) so the cheap triage can't silently drop a good lead.
const cAudit = likelyC.filter((_, i) => i % C_AUDIT_EVERY === 0).slice(0, 60)

if (proposedA.length || boundaryB.length || cAudit.length) {
  const ADV_SCHEMA = {
    type: 'object', additionalProperties: false,
    properties: {
      demoteA: { type: 'array', items: { type: 'string' }, description: 'candidateIds of proposed-A leads that should NOT be A (weak/disqualified on a second look)' },
      promoteB: { type: 'array', items: { type: 'string' }, description: 'candidateIds from BOUNDARY B that genuinely deserve A (strong fit+intent AND a real observed budget signal)' },
      rescueC: { type: 'array', items: { type: 'string' }, description: 'candidateIds from the reject sample that look misrouted and deserve a human review (→ Tier B)' },
      notes: { type: 'string' },
    },
    required: ['demoteA', 'promoteB', 'rescueC'],
  }
  const adv = await agent(
    `Adversarial review for lead quality. ${ICP}\n\n1) PROPOSED A-TIER leads (must be genuinely high-value — real budget signal, strong fit+intent, no disqualifier). Try to DEFEAT each: list candidateIds that should be demoted (weak fit, only inferred budget dressed up, a missed disqualifier).\n2) BOUNDARY B leads (just below A): list candidateIds that genuinely deserve A — ONLY if strong fit+intent AND a real OBSERVED budget signal (funding or an eng hire). Be strict.\n3) REJECT SAMPLE (was routed to C by a cheap pass). List candidateIds that look MISROUTED and deserve a second look (→ review queue). Be conservative; only obvious misroutes.\n\nPROPOSED A (JSON):\n${JSON.stringify(proposedA.map((e) => ({ candidateId: e.candidateId, name: e.name, composite: e.composite, fit: e.fit, intent: e.intent, budget: e.budget, fitReasons: e.fitReasons, intentReasons: e.intentReasons })))}\n\nBOUNDARY B (near A):\n${JSON.stringify(boundaryB.map((e) => ({ candidateId: e.candidateId, name: e.name, composite: e.composite, gapToPromote: e.gapToPromote })))}\n\nREJECT SAMPLE (JSON):\n${JSON.stringify(cAudit.map(full))}`,
    { label: 'adversary', phase: 'Adversary', model: 'opus', effort: 'high', schema: ADV_SCHEMA },
  )
  const demote = new Set((adv && adv.demoteA) || [])
  for (const e of entries) {
    if (e.tier === 'A' && demote.has(e.candidateId)) {
      e.tier = 'B'; e.status = 'review'
      e.demotedByAdversary = true // must NOT be re-promoted by the thin-niche relax below
      e.gapToPromote = e.gapToPromote || 'Demoted by adversarial review — confirm a hard budget signal.'
    }
  }
  // Promote boundary B's the adversary endorsed — but ONLY with a real observed budget signal.
  const promote = new Set((adv && adv.promoteB) || [])
  for (const e of entries) {
    if (e.tier === 'B' && promote.has(e.candidateId) && e.budget === 'observed' && !e.demotedByAdversary) {
      e.tier = 'A'; e.status = 'active'
    }
  }
  // Rescue misrouted rejects into the review queue (never silently dropped). These bypass the
  // deep-qualify disqualifier gate, so flag them as unscreened — do NOT auto-promote them.
  const rescue = new Set((adv && adv.rescueC) || [])
  for (const c of cAudit) {
    if (!rescue.has(c.candidateId)) continue
    entries.push({
      candidateId: c.candidateId, name: c.name, domain: c.domain || null, tier: 'B', status: 'review',
      composite: 60, fit: 60, intent: 55, budget: 'inferred', corroboration: (c.rawSignals || []).length,
      fitReasons: ['Rescued from the reject pile by adversarial audit (not deep-screened)'], intentReasons: [],
      missingHardProof: 'verification', gapToPromote: 'Misrouted by cheap triage — review and confirm ICP fit.',
      sources: sourcesOf(c), rescued: true, disqualifierScreened: false,
    })
  }
  log(`Adversary: demoted ${demote.size} A→B, rescued ${rescue.size} reject(s) to review`)
}

// Completeness: every triage-rejected candidate that wasn't rescued lands in C (archived),
// so nothing a cheap pass dropped is silently lost — it's inspectable, just not in the queue.
const inEntries = new Set(entries.map((e) => e.candidateId))
for (const c of likelyC) {
  if (inEntries.has(c.candidateId)) continue
  entries.push({
    candidateId: c.candidateId, name: c.name, domain: c.domain || null, tier: 'C', status: 'archived',
    composite: 0, fit: 0, intent: 0, budget: 'none', corroboration: sourcesOf(c).length,
    fitReasons: ['Routed out by triage (not deep-qualified)'], intentReasons: [], sources: sourcesOf(c),
  })
  inEntries.add(c.candidateId)
}
// Maybes deferred by the caps are recorded as C/deferred (re-runnable, never silently dropped).
for (const c of deferredMaybes) {
  if (inEntries.has(c.candidateId)) continue
  entries.push({
    candidateId: c.candidateId, name: c.name, domain: c.domain || null, tier: 'C', status: 'deferred',
    composite: 0, fit: 0, intent: 0, budget: 'none', corroboration: sourcesOf(c).length,
    fitReasons: ['Triage-plausible but deferred by run caps — re-run to deep-qualify'], intentReasons: [], sources: sourcesOf(c),
  })
  inEntries.add(c.candidateId)
}

// ---- Stage 4: thin-niche relax + assemble -----------------------------------
const aCount = entries.filter((e) => e.tier === 'A').length
if (aCount < 5) {
  // Funnel-floor relax: promote the strongest organic B's (NOT adversary-demoted or unscreened
  // rescues) so a thin niche isn't empty without undoing the adversary's "should NOT be A" call.
  const promotable = entries
    .filter((e) => e.tier === 'B' && e.composite >= 78 && e.fit >= 70 && !e.demotedByAdversary && !e.rescued)
    .sort((a, b) => b.composite - a.composite)
    .slice(0, 5 - aCount)
  for (const e of promotable) { e.tier = 'A'; e.status = 'active' }
  if (promotable.length) log(`Thin-niche relax: promoted ${promotable.length} strong B→A (only ${aCount} A's)`)
}

// Cap + sort Tier B so the review queue stays usable. Overflow is DEMOTED to C (archived,
// demotedFrom:'B') — kept in the output, just out of the active review queue (never dropped).
const MAX_B = caps.maxB || 50
const A = entries.filter((e) => e.tier === 'A').sort((a, b) => b.composite - a.composite)
let B = entries.filter((e) => e.tier === 'B').sort((a, b) => b.composite - a.composite)
const bOverflow = []
if (B.length > MAX_B) {
  log(`Capping B ${B.length} → ${MAX_B} (${B.length - MAX_B} demoted to C/archived)`)
  for (const e of B.slice(MAX_B)) { e.tier = 'C'; e.status = 'archived'; e.demotedFrom = 'B'; bOverflow.push(e) }
  B = B.slice(0, MAX_B)
}
const C = entries.filter((e) => e.tier === 'C')

const final = [...A, ...B, ...C]
log(`Done: A=${A.length} B=${B.length} C=${C.length}`)
return { niche, counts: { A: A.length, B: B.length, C: C.length }, entries: final }

// ---- helpers ----------------------------------------------------------------
function safeParse(s) { try { return JSON.parse(s) } catch { return {} } }
function dedupeById(list) {
  const seen = new Set(); const out = []
  for (const c of list) { if (!c || !c.candidateId || seen.has(c.candidateId)) continue; seen.add(c.candidateId); out.push(c) }
  return out
}
function chunk(list, n) { const out = []; for (let i = 0; i < list.length; i += n) out.push(list.slice(i, i + n)); return out }
function slim(c) { return { candidateId: c.candidateId, name: c.name, domain: c.domain || null, signals: (c.rawSignals || []).map((s) => s.signalText).slice(0, 4) } }
function full(c) { return { candidateId: c.candidateId, name: c.name, domain: c.domain || null, sources: sourcesOf(c), signals: (c.rawSignals || []).map((s) => ({ class: s.class, text: s.signalText })), person: c.meta ? { name: c.meta.personName, title: c.meta.title, company: c.meta.company, location: c.meta.location } : undefined, newestSignalAt: c.newestSignalAt } }
function sourcesOf(c) { return Array.from(new Set((c.rawSignals || []).map((s) => s.source))) }

function buildEntry(c, j) {
  const fit = clamp(j.fit), intent = clamp(j.intent)
  const budgetFactor = j.budget === 'observed' ? 1.0 : j.budget === 'inferred' ? 0.85 : 0.6
  // Geometric composite — FIT and INTENT are kill-factors, BUDGET only depresses.
  const composite = Math.round(100 * Math.pow(fit / 100, 0.5) * Math.pow(intent / 100, 0.4) * Math.pow(budgetFactor, 0.1))
  const corroboration = sourcesOf(c).length
  const proofs = { observedBudget: j.budget === 'observed', freshTiming: !!j.freshTiming, strongIntent: intent >= 70 }
  const proofCount = (proofs.observedBudget ? 1 : 0) + (proofs.freshTiming ? 1 : 0) + (proofs.strongIntent ? 1 : 0)

  let tier, status
  if (j.disqualifierHit || composite < 55 || fit < 40) { tier = 'C'; status = 'archived' }
  else if (composite >= 80 && proofs.observedBudget && (proofs.freshTiming || proofs.strongIntent)) { tier = 'A'; status = 'active' }
  else if (fit >= 60 && intent >= 55 && proofCount >= 1 && composite >= 60) { tier = 'B'; status = 'review' }
  else { tier = 'C'; status = 'archived' }

  return {
    candidateId: c.candidateId, name: c.name, domain: c.domain || null, tier, status,
    composite, fit, intent, budget: j.budget, corroboration,
    fitReasons: (j.fitReasons || []).slice(0, 4), intentReasons: (j.intentReasons || []).slice(0, 4),
    missingHardProof: tier === 'B' ? mostValuableMissing(proofs) : undefined,
    gapToPromote: tier !== 'C' ? (j.gapToPromote || '') : undefined,
    sources: sourcesOf(c),
    disqualifierReason: j.disqualifierHit ? (j.disqualifierReason || 'disqualified') : undefined,
    // Carry source-specific identity (e.g. the LinkedIn person handle) through to promote.
    meta: c.meta || undefined,
  }
}
function clamp(n) { n = Number(n) || 0; return n < 0 ? 0 : n > 100 ? 100 : n }
function mostValuableMissing(p) { if (!p.observedBudget) return 'observed budget (funding or eng hire)'; if (!p.freshTiming) return 'a fresh/recent signal'; if (!p.strongIntent) return 'stronger build intent'; return 'corroborating signal' }
