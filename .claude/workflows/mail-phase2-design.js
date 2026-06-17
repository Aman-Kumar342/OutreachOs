export const meta = {
  name: 'mail-phase2-design',
  description: 'Design Phase 2 — Claude per-lead email personalization. Research what works in 2026, mine our existing voice + proof library + Atlas lead schema, draft and stress-test the personalization prompt, design the API + UI integration, return a ready-to-implement spec.',
  phases: [
    { title: 'Phase A · Research (parallel)', detail: '8 agents: 4 web research (cold-email patterns 2026, personalization psychology, Anthropic best practices, deliverability) + 4 our-data miners (voice rules, proof library, lead schema, existing drafts)' },
    { title: 'Phase B · Prompt design (parallel)', detail: '3 prompt-engineers each draft a candidate prompt with different framings (proof-first, signal-first, story-first)' },
    { title: 'Phase C · Adversarial prompt test', detail: '3 critics × 3 prompts = 9 stress tests against real Atlas lead fixtures + edge cases' },
    { title: 'Phase D · Implementation spec', detail: 'Synthesize into a single spec: chosen prompt, API shape, UI changes, graceful-degradation strategy, cost guardrails' },
  ],
}

// ---- Phase A · Research (parallel) ----------------------------------------
phase('Phase A · Research (parallel)')

const ICP_LINE = 'Founders/CTOs of seed–Series A SaaS whose MVP is buckling under real production load + ops/automation buyers commissioning multi-agent builds. Deal range $10k–$50k+.'

const WEB_QUERIES = [
  '2026 cold email personalization what actually works technical buyers',
  'Anthropic Claude prompt engineering for email personalization best practices',
  'deliverability vs personalization tradeoff how much customization is too much',
  'cold email opening line patterns that get responses from CTOs 2026',
]

const FINDING_SCHEMA = {
  type: 'object',
  properties: {
    keyFindings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          claim: { type: 'string' },
          evidence: { type: 'string' },
          applicableHow: { type: 'string' },
        },
        required: ['claim', 'applicableHow'],
      },
    },
  },
  required: ['keyFindings'],
}

const webTasks = WEB_QUERIES.map((q, i) => () =>
  agent(
    `You are researcher #${i + 1} for an outreach studio. Our ICP: ${ICP_LINE}\n\n` +
      `Research this query via web search: "${q}"\n\n` +
      `Surface CONCRETE, CURRENT (2025-2026) tactics relevant to per-lead AI personalization of cold outreach emails. Cite specific patterns / studies / posts. Return 3-6 sharp findings each tied to "how we'd apply it to a Claude personalization prompt."`,
    { label: `web:${q.slice(0, 32)}`, phase: 'Phase A · Research (parallel)', schema: FINDING_SCHEMA }
  )
)

const DATA_TASKS = [
  { label: 'mine:voice-rules', prompt: 'Read state/inspo-posts.json — extract voiceRules[] and avoidList[] verbatim. JSON.' },
  { label: 'mine:proof-library', prompt: 'Read state/proof-library.json. Return all cases with id, title, vertical, pain, quantifiedResult, status. Note which ones match our ICP wedges (SaaS-MVP-rebuild vs multi-agent-ops). JSON.' },
  { label: 'mine:lead-shape', prompt: 'Read D:\\Work\\Outreachos\\Atlas\\packages\\db\\src\\schema\\leads.ts and companies.ts and contacts.ts. List every field on the joined lead+company+contact that a personalization prompt could meaningfully use (industry, employee count, suggested_asset, top_opportunities, recent activity, contact title, etc). JSON.' },
  { label: 'mine:existing-drafts', prompt: 'Read state/inspo-posts.json posts[]. Look at the CTAs and bodies of the value-bomb / proof-drop posts. What CTA patterns make sense as the END of a cold email vs the END of a LinkedIn post? Return 6-8 CTA patterns we should reuse + which ones to AVOID for email. JSON.' },
]
const dataTasks = DATA_TASKS.map((t) => () =>
  agent(t.prompt, { label: t.label, phase: 'Phase A · Research (parallel)' })
)

const grounded = await parallel([...webTasks, ...dataTasks])
const webFindings = grounded.slice(0, WEB_QUERIES.length).filter(Boolean)
const ourData = grounded.slice(WEB_QUERIES.length).filter(Boolean)
log(`Phase A done: ${webFindings.length} web + ${ourData.length} data findings`)

// ---- Phase B · Prompt design (parallel) -----------------------------------
phase('Phase B · Prompt design (parallel)')

const PROMPT_SCHEMA = {
  type: 'object',
  properties: {
    framing: { type: 'string' },
    systemPrompt: { type: 'string' },
    userPromptTemplate: { type: 'string' },
    expectedOutputShape: { type: 'object' },
    tokenBudget: { type: 'object', properties: { input: { type: 'number' }, output: { type: 'number' } } },
    rationale: { type: 'string' },
    failureModesWatched: { type: 'array', items: { type: 'string' } },
  },
  required: ['framing', 'systemPrompt', 'userPromptTemplate', 'rationale'],
}

const FRAMINGS = [
  { id: 'proof-first', focus: 'Lead the email with the strongest proof case that matches this lead\'s tier/vertical/pain. Personalization is the WRAPPER around the proof, not the substance.' },
  { id: 'signal-first', focus: 'Lead with the specific buying signal we detected (top_opportunities[0], suggested_asset, recent activity). Proof comes in para 2 as the credibility anchor.' },
  { id: 'story-first', focus: 'Open with a one-sentence pattern-interrupt story relevant to the lead\'s pain. Then "we did this for X, here\'s the result." Story-first hooks land well with technical founders.' },
]

const draftPrompts = await parallel(
  FRAMINGS.map((f) => () =>
    agent(
      `You are a senior prompt engineer designing the system + user prompt for Claude to PERSONALIZE a cold email per-lead.\n\n` +
        `ICP: ${ICP_LINE}\n\n` +
        `FRAMING for your prompt: ${f.focus}\n\n` +
        `CONTEXT TO LEVERAGE (inputs that will be available at call time):\n${JSON.stringify(ourData).slice(0, 16000)}\n\n` +
        `RESEARCH FINDINGS:\n${JSON.stringify(webFindings).slice(0, 12000)}\n\n` +
        `Design a system prompt + user prompt template (with handlebar-style placeholders like {{lead.company}}, {{lead.industry}}, {{lead.topOpportunity}}, {{proof.case}}, {{voiceRules}}, {{originalDraft}}). The user prompt should pass: original draft, lead enrichment, matched proof case, voice rules, and ask Claude to rewrite the draft personalized to this specific lead in our voice.\n\n` +
        `Constraints:\n` +
        `- Output should be JSON: { subject, body, personalizationReasoning, claimsCited[], avoidedWords[] }\n` +
        `- Token budget: input ≤8000, output ≤1500. Email body should be ≤150 words.\n` +
        `- The prompt MUST enforce voice rules (no em-dashes, no banned words list) and MUST forbid inventing any number not in the matched proof case.\n` +
        `- The prompt should refuse to send if it doesn't have at least: contactName OR firstName, companyName, AND one of (industry, pain, suggestedAsset, topOpportunity).\n` +
        `- Failure modes to specifically design against: generic-sounding output, fabricated stats, lead's full name dropped into 5 sentences, "I hope this finds you well", overly long, em-dashes, "I noticed you" (overused phrase).\n\n` +
        `Return the full prompt design.`,
      { label: `prompt:${f.id}`, phase: 'Phase B · Prompt design (parallel)', schema: PROMPT_SCHEMA, effort: 'high' }
    )
  )
)
const promptCandidates = draftPrompts.filter(Boolean)
log(`Phase B done: ${promptCandidates.length} prompt candidates`)

// ---- Phase C · Adversarial prompt test ------------------------------------
phase('Phase C · Adversarial prompt test')

// Simulated lead fixtures (representative + edge cases)
const FIXTURES = [
  {
    name: 'happy-path-saas',
    lead: {
      company: 'Stitchly', contactName: 'Maya Park', title: 'CTO', industry: 'B2B SaaS',
      domain: 'stitchly.io', tier: 'B', employeeRange: '11-50',
      topOpportunity: 'Migrate hot paths off the request thread; index plan drift on the analytics queries.',
      suggestedAsset: 'Production Readiness Audit',
      originalDraft: {
        subject: 'Quick thought on Stitchly\'s scaling moment',
        body: 'Hi, saw your team is growing fast. We help SaaS companies handle scale. Would love to chat. Thanks.',
      },
      matchedProof: { id: 'proof-saas-rebuild', quantifiedResult: 'P95 4.2s → 380ms at 3x data volume' },
    },
  },
  {
    name: 'sparse-data-edge',
    lead: {
      company: 'Acme', contactName: null, title: null, industry: null,
      domain: 'acme.com', tier: 'C', employeeRange: null,
      topOpportunity: null, suggestedAsset: null,
      originalDraft: { subject: 'Question for Acme', body: 'Hi there. We do automation. Worth a chat?' },
      matchedProof: null,
    },
  },
  {
    name: 'multi-agent-ops',
    lead: {
      company: 'Northwind Insurance', contactName: 'Dana Reyes', title: 'VP Operations', industry: 'Insurance',
      domain: 'northwind.example', tier: 'A', employeeRange: '101-250',
      topOpportunity: 'Manual claims-review backlog growing past 4-day SLA after Series B headcount.',
      suggestedAsset: 'Multi-Agent Claims Triage Build',
      originalDraft: { subject: 'Reviewer headcount vs claims-automation', body: 'Hi Dana, claims processing in insurance is hard. We can help.' },
      matchedProof: { id: 'proof-arcadia-claims', quantifiedResult: '60% reduction in review time, 2 reviewer-days/week reclaimed' },
    },
  },
]

const CRITICS = [
  { id: 'voice', prompt: 'Does the output violate our voice rules? em-dashes (mid-sentence " — "), banned words ("10x", "revolutionary", "seamless", "transformation", "leverage", "unleash", "unlock", "transform", "game-changer"), "I hope this finds you well", "I noticed you"? Reject on any hit.' },
  { id: 'proof-integrity', prompt: 'Does the output invent any number not in matchedProof.quantifiedResult? Are claims attributable? On sparse-data lead (no matchedProof), did the prompt correctly OMIT all numeric claims?' },
  { id: 'icp-personalization', prompt: 'Does the output feel SPECIFIC to this lead? On happy-path, does it reference Stitchly\'s actual situation (hot paths, query plan drift) or generic "growing fast"? On sparse-data, does it gracefully degrade (no fabricated specificity)? On multi-agent-ops, does it match Dana\'s reality (insurance claims, post-Series-B)?' },
]

const VERDICT_SCHEMA = {
  type: 'object',
  properties: {
    pass: { type: 'boolean' },
    confidence: { type: 'string', enum: ['low', 'medium', 'high'] },
    issues: { type: 'array', items: { type: 'string' } },
    sampleOutput: { type: 'string', description: 'A mock of what Claude would output running this prompt against the fixture' },
  },
  required: ['pass'],
}

// Pipeline: each prompt × fixture → sample output (via simulator agent) → 3 critic verdicts
const testRuns = []
for (const prompt of promptCandidates) {
  for (const fixture of FIXTURES) {
    testRuns.push({ prompt, fixture })
  }
}

const tested = await pipeline(
  testRuns,
  // Stage 1: simulate Claude's output given the prompt + fixture
  ({ prompt, fixture }) =>
    agent(
      `You are simulating Claude running this personalization prompt against a lead fixture. Return the JSON output Claude would produce.\n\n` +
        `SYSTEM PROMPT:\n${prompt.systemPrompt}\n\n` +
        `USER PROMPT (with placeholders filled from fixture):\n${prompt.userPromptTemplate}\n\n` +
        `FIXTURE: ${JSON.stringify(fixture, null, 2)}\n\n` +
        `Be honest — if the prompt would produce generic output for this fixture, simulate that. Output ONLY the JSON Claude would return.`,
      {
        label: `simulate:${prompt.framing}/${fixture.name}`,
        phase: 'Phase C · Adversarial prompt test',
        schema: { type: 'object', properties: { subject: { type: 'string' }, body: { type: 'string' }, personalizationReasoning: { type: 'string' }, claimsCited: { type: 'array', items: { type: 'string' } } }, required: ['subject', 'body'] },
      }
    ).then((output) => ({ prompt, fixture, output })),
  // Stage 2: 3 critics judge in parallel
  ({ prompt, fixture, output }) =>
    parallel(
      CRITICS.map((c) => () =>
        agent(
          `Critic "${c.id}" reviewing simulated Claude output for fixture "${fixture.name}" using prompt framing "${prompt.framing}".\n\n${c.prompt}\n\nFIXTURE:\n${JSON.stringify(fixture, null, 2)}\n\nSIMULATED OUTPUT:\n${JSON.stringify(output, null, 2)}\n\nReturn pass:true only if the output cleanly satisfies the lens. Default to pass:false if uncertain.`,
          { label: `critic:${c.id}:${prompt.framing}/${fixture.name}`, phase: 'Phase C · Adversarial prompt test', schema: VERDICT_SCHEMA }
        )
      )
    ).then((verdicts) => {
      const v = (verdicts || []).filter(Boolean)
      const passes = v.filter((x) => x.pass).length
      return { promptFraming: prompt.framing, fixture: fixture.name, output, verdicts: v, passes, total: v.length }
    })
)

const testResults = tested.filter(Boolean)

// Score each prompt
const scoreByPrompt = {}
for (const t of testResults) {
  if (!scoreByPrompt[t.promptFraming]) scoreByPrompt[t.promptFraming] = { passes: 0, total: 0, runs: [] }
  scoreByPrompt[t.promptFraming].passes += t.passes
  scoreByPrompt[t.promptFraming].total += t.total
  scoreByPrompt[t.promptFraming].runs.push(t)
}
log(`Phase C done: tested ${testResults.length} prompt×fixture combos with 3 critics each`)

// ---- Phase D · Implementation spec ---------------------------------------
phase('Phase D · Implementation spec')

const SPEC_SCHEMA = {
  type: 'object',
  properties: {
    chosenPrompt: { type: 'object' },
    chosenRationale: { type: 'string' },
    apiDesign: {
      type: 'object',
      properties: {
        endpoint: { type: 'string' },
        request: { type: 'object' },
        response: { type: 'object' },
        gracefulDegradation: { type: 'string' },
      },
    },
    uiChanges: {
      type: 'array',
      items: {
        type: 'object',
        properties: { where: { type: 'string' }, change: { type: 'string' }, priority: { type: 'string', enum: ['must', 'should', 'nice'] } },
        required: ['where', 'change'],
      },
    },
    settingsRequired: {
      type: 'array',
      items: {
        type: 'object',
        properties: { envVar: { type: 'string' }, purpose: { type: 'string' }, ifMissing: { type: 'string' } },
        required: ['envVar', 'purpose', 'ifMissing'],
      },
    },
    costGuardrails: { type: 'array', items: { type: 'string' } },
    rolloutPhases: { type: 'array', items: { type: 'string' } },
    risksAndMitigations: { type: 'array', items: { type: 'object', properties: { risk: { type: 'string' }, mitigation: { type: 'string' } }, required: ['risk', 'mitigation'] } },
  },
  required: ['chosenPrompt', 'chosenRationale', 'apiDesign', 'uiChanges', 'settingsRequired'],
}

const spec = await agent(
  `Synthesize the final Phase 2 implementation spec for "Claude per-lead email personalization in OutreachOS Mail Studio."\n\n` +
    `CONTEXT:\n` +
    `- Architecture: Atlas backend + OutreachOS dashboard. Atlas owns send/sequence/reply. OutreachOS is the rich UI.\n` +
    `- Phase 1 (Inbox + Action Board) is live at /mail.\n` +
    `- We share Supabase between both apps.\n` +
    `- The Outreach review section (at /outreach) shows drafts. The Inbox at /mail has a disabled "Draft reply (Phase 2)" button.\n\n` +
    `INPUTS:\n` +
    `- Prompt candidates and adversarial test scores: ${JSON.stringify(scoreByPrompt, null, 2).slice(0, 16000)}\n` +
    `- Web findings: ${JSON.stringify(webFindings).slice(0, 6000)}\n\n` +
    `Produce:\n` +
    `1. chosenPrompt — pick the prompt with the highest adversarial test pass rate (or synthesize a hybrid if 2 framings excel at different things)\n` +
    `2. chosenRationale — why this prompt wins\n` +
    `3. apiDesign — POST /api/atlas/personalize endpoint: request shape (leadId or draftId + optional model override), response shape (subject, body, reasoning, claimsCited), and CRUCIALLY the graceful-degradation strategy when ANTHROPIC_API_KEY is missing (return original draft unchanged + a flag indicating no AI was applied)\n` +
    `4. uiChanges — every UI change needed: button placements ("Re-personalize" in /outreach draft cards, "Draft reply" enabled in /mail Inbox, bulk-personalize in Leads grid, settings card showing AI status), priority must/should/nice\n` +
    `5. settingsRequired — env vars: ANTHROPIC_API_KEY (the key), ANTHROPIC_MODEL (default claude-sonnet-4-6), and what each falls back to if missing\n` +
    `6. costGuardrails — per-call max tokens, per-day budget cap (default $5/day), telemetry to record token spend per personalization\n` +
    `7. rolloutPhases — sequence the code changes from "ship the rails (passthrough)" to "live Claude calls" to "bulk + reply drafting"\n` +
    `8. risksAndMitigations — biggest risks (cost blowup, prompt regression, deliverability shifts, voice drift) and mitigations\n`,
  { label: 'spec:final', phase: 'Phase D · Implementation spec', schema: SPEC_SCHEMA, effort: 'high' }
)

return { promptCandidates, testResults: testResults.slice(0, 30), scoreByPrompt, spec }
