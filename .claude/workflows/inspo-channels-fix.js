export const meta = {
  name: 'inspo-channels-fix',
  description: 'Remediate the Sales Nav + contractor playbooks per the audit findings. Replaces hallucinated proof-case references with proof-saas-rebuild / proof-arcadia-claims, fixes Sales Nav syntax issues, prunes target job titles to real LinkedIn postings.',
  phases: [
    { title: 'Phase 0 · Load', detail: 'Read current channels.salesNav + channels.jobApp and the approved proof cases' },
    { title: 'Phase 1 · Remediate (parallel)', detail: 'One rewriter per playbook, in parallel' },
    { title: 'Phase 2 · Re-verify', detail: 'Verify both rewrites pass the same audits that flagged the originals' },
  ],
}

phase('Phase 0 · Load')

const LOAD_SCHEMA = {
  type: 'object',
  properties: {
    salesNav: { type: 'object' },
    jobApp: { type: 'object' },
    icpPrimary: { type: 'string' },
    proofCases: {
      type: 'array',
      items: {
        type: 'object',
        properties: { id: { type: 'string' }, title: { type: 'string' }, quantifiedResult: { type: 'string' }, vertical: { type: 'string' }, status: { type: 'string' } },
        required: ['id', 'quantifiedResult'],
      },
    },
  },
  required: ['salesNav', 'jobApp', 'proofCases'],
}

const loaded = await agent(
  `Read from D:\\Work\\Outreachos\\OutreachOs:\n` +
    `1. state/inspo-posts.json — return channels.salesNav (full), channels.jobApp (full), icp.primary\n` +
    `2. state/proof-library.json — return cases.map(c=>({id, title, quantifiedResult, vertical, status})) — only cases with status verified or draft.\n\n` +
    `Return matching the schema.`,
  { label: 'load:channels-and-proofs', phase: 'Phase 0 · Load', schema: LOAD_SCHEMA }
)

const { salesNav, jobApp, icpPrimary, proofCases } = loaded
const proofIdsText = proofCases.map((c) => `${c.id} (${c.quantifiedResult})`).join('\n  - ')

// ---- Phase 1 · Remediate (parallel) ---------------------------------------
phase('Phase 1 · Remediate (parallel)')

const SALES_NAV_SCHEMA = {
  type: 'object',
  properties: {
    icp: { type: 'string' },
    savedSearches: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          booleanQuery: { type: 'string' },
          postedKeywordFilter: { type: 'string' },
          filters: { type: 'object' },
          why: { type: 'string' },
        },
        required: ['name', 'booleanQuery', 'why'],
      },
    },
    signalTriggers: { type: 'array', items: { type: 'string' } },
    manualTriggers: { type: 'array', items: { type: 'string' } },
    firstTouchTemplates: {
      type: 'array',
      items: {
        type: 'object',
        properties: { trigger: { type: 'string' }, message: { type: 'string' } },
        required: ['trigger', 'message'],
      },
    },
    cadence: { type: 'array', items: { type: 'string' } },
    notes: { type: 'array', items: { type: 'string' } },
  },
  required: ['savedSearches', 'firstTouchTemplates', 'cadence'],
}

const JOB_APP_SCHEMA = {
  type: 'object',
  properties: {
    targetJobTitles: { type: 'array', items: { type: 'string' } },
    redFlagsToSkip: { type: 'array', items: { type: 'string' } },
    positioning: { type: 'string' },
    proposalTemplate: { type: 'string' },
    proposalTemplateMultiAgent: { type: 'string' },
    portfolioAngle: { type: 'string' },
    pricingScript: { type: 'string' },
    notes: { type: 'array', items: { type: 'string' } },
  },
  required: ['targetJobTitles', 'positioning', 'proposalTemplate'],
}

const SALES_NAV_AUDIT_FINDINGS = `AUDIT FINDINGS to fix:
1. Sales Nav booleans search PROFILE fields (headline/summary/experience) — they do NOT search post text. Move trigger language (vibe-coded, thrilled to share, multi-agent in prod, announcing) into a SEPARATE postedKeywordFilter field on each search (Sales Nav has a "Posted on LinkedIn keyword" filter for this). Keep profile-language in booleanQuery.
2. "Senior" seniority + Staff/Principal IC titles is contradictory — Staff/Principal are typically "Senior" tier in Sales Nav (not Director/VP). Split S6 into two searches if needed: one for IC (Senior) and one for leaders (Director/VP).
3. Bare token "agent" in booleans pulls travel/real-estate/insurance agent noise. Always wrap as "AI agent" OR "agent workflow" OR "agent build".
4. "Current job title" is a typeahead facet in Sales Nav, not free-text. Where the original used currentJobTitle: ["Head of AI", "Head of Automation"], note these must be selected from the typeahead — flag any title that doesn't resolve there.
5. Add explicit connection-request mechanic between Day 0 and Day 2: "Day 1 — send connection request referencing the Day 0 comment thread. If accepted, Day 2 is a DM; if not accepted by Day 4, send Day 2 as InMail."
6. Pre-stage Day 6 "Context Rot Field Note" assets — name 3-5 concrete artifacts (one per stack: LangGraph, CrewAI, vibe-coded MVP, multi-tenant auth, token-cost) so they're not invented on send day.
7. Add a separate "manualTriggers" section noting that outage / status-page / AWS bill-spike triggers are sourced OUTSIDE Sales Nav (statuspage.io monitoring, BetterStack, Twitter listening) — they won't surface in saved searches.
8. Add explicit "max 2 touches if zero engagement by Day 6, exit to 90-day nurture" branch.
9. Drop the "$10k–$50k engagements" phrase from Day 11 message — replace with "the decision tree we use with post-Series-A teams". Removes pitch-y price tag.
10. Cadence should specify InMail vs post-accept-DM mechanic per step.`

const JOB_APP_AUDIT_FINDINGS = `AUDIT FINDINGS to fix:
1. The original proposal template referenced /case/stripe-webhook-n1 which does NOT exist in proof-library.json. REPLACE with /case/proof-saas-rebuild and use its REAL numbers: P95 4.2s → 380ms at 3x data volume via queue workers + connection pool + targeted query refactor. Do NOT invent new numbers.
2. Pricing script claimed "shipped 4 production agent systems" — this is unbacked. We have ONE multi-agent proof case: proof-arcadia-claims (60% claims-review time cut + 2 reviewer-days/week reclaimed via triage agent + human checkpoint). Anchor multi-agent claims ONLY to that, and write it as "shipped one production multi-agent system: a claims-review triage agent that cut review time 60% for a regional underwriter" — not "4 systems".
3. Produce a SECOND proposal template variant (proposalTemplateMultiAgent) for multi-agent ops job posts, anchored to proof-arcadia-claims. The original used one template for both wedges; needs split.
4. Prune target job titles to ones that REALLY appear on LinkedIn Jobs. Drop or convert to keyword filters: "Rescue / Turnaround Engineer", "Performance Engineer — p95/p99 latency", "Ops Lead — AI Internal Tools", "Agentic Workflow Architect / LangGraph Engineer", "Automation Engineer — n8n / Temporal / Zapier replacement", "Technical Co-founder (interim) / Engineering Advisor". Keep titles that exist as real LinkedIn job-board postings: Senior Backend Engineer (Contract), Staff Engineer Performance & Scalability, Site Reliability Engineer (Contract), Principal Engineer, Database Performance Consultant, AI/LLM Engineer, Fractional CTO, Platform Engineer (Kubernetes), Solutions Architect AI, Founding AI Engineer, Senior MLOps/LLMOps Engineer.`

const [newSalesNav, newJobApp] = await parallel([
  () =>
    agent(
      `Rewrite this LinkedIn Sales Navigator playbook to fix every audit finding. Keep all the strong existing structure; ONLY fix what the findings call out. ICP: ${icpPrimary}\n\n${SALES_NAV_AUDIT_FINDINGS}\n\nCURRENT PLAYBOOK:\n${JSON.stringify(salesNav, null, 2)}\n\nReturn the corrected playbook. Add new fields if needed (postedKeywordFilter on each savedSearch, manualTriggers array, notes array for caveats).`,
      { label: 'fix:sales-nav', phase: 'Phase 1 · Remediate (parallel)', schema: SALES_NAV_SCHEMA, effort: 'high' }
    ),
  () =>
    agent(
      `Rewrite this contractor-job-application playbook to fix every audit finding. ICP: ${icpPrimary}\n\n` +
        `APPROVED PROOF CASES (the ONLY ones you can cite — no invented case slugs):\n  - ${proofIdsText}\n\n` +
        `${JOB_APP_AUDIT_FINDINGS}\n\nCURRENT PLAYBOOK:\n${JSON.stringify(jobApp, null, 2)}\n\nReturn the corrected playbook. Both proposalTemplate (SaaS-rebuild wedge → proof-saas-rebuild) and proposalTemplateMultiAgent (multi-agent ops wedge → proof-arcadia-claims) must reference REAL proof case IDs and use the REAL quantifiedResult numbers verbatim. No fabricated stats.`,
      { label: 'fix:contractor', phase: 'Phase 1 · Remediate (parallel)', schema: JOB_APP_SCHEMA, effort: 'high' }
    ),
])

// ---- Phase 2 · Re-verify --------------------------------------------------
phase('Phase 2 · Re-verify')

const VERDICT_SCHEMA = {
  type: 'object',
  properties: {
    pass: { type: 'boolean' },
    confidence: { type: 'string', enum: ['low', 'medium', 'high'] },
    remainingIssues: { type: 'array', items: { type: 'string' } },
  },
  required: ['pass'],
}

const validIdsList = proofCases.map((c) => c.id).join(', ')

const [snVerdict, jaVerdict] = await parallel([
  () =>
    agent(
      `Re-verify the rewritten Sales Nav playbook addresses these original audit findings:\n${SALES_NAV_AUDIT_FINDINGS}\n\nREWRITTEN:\n${JSON.stringify(newSalesNav, null, 2)}\n\nReturn pass:true only if ALL findings are addressed. List any remaining issues.`,
      { label: 'verify:sales-nav', phase: 'Phase 2 · Re-verify', schema: VERDICT_SCHEMA, effort: 'high' }
    ),
  () =>
    agent(
      `Re-verify the rewritten contractor playbook. Critical checks:\n` +
        `- Every proof reference in proposalTemplate and proposalTemplateMultiAgent must be EXACTLY one of: ${validIdsList}\n` +
        `- No fabricated metrics. Numbers must match the approved cases.\n` +
        `- targetJobTitles must be realistic LinkedIn Job-board titles.\n` +
        `- pricingScript multi-agent claim must NOT say "4 systems" — must be backed by proof-arcadia-claims only.\n\n` +
        `REWRITTEN:\n${JSON.stringify(newJobApp, null, 2)}\n\nReturn pass:true only if ALL checks pass.`,
      { label: 'verify:contractor', phase: 'Phase 2 · Re-verify', schema: VERDICT_SCHEMA, effort: 'high' }
    ),
])

return {
  salesNav: newSalesNav,
  jobApp: newJobApp,
  verdicts: { salesNav: snVerdict, jobApp: jaVerdict },
}
