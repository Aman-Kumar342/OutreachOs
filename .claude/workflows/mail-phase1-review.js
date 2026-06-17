export const meta = {
  name: 'mail-phase1-review',
  description: 'Adversarial review of the Mail Studio Phase 1 implementation. 6 specialist agents audit code correctness, action-board logic, data-access security, UX/info-architecture, edge cases, and synthesize a prioritized fix-list.',
  phases: [
    { title: 'Phase A · 5 parallel lenses', detail: 'Code, action logic, data security, UX, edge cases — each reviews the same files from a different angle' },
    { title: 'Phase B · Synthesize', detail: 'One synthesizer merges into a prioritized fix-list' },
  ],
}

phase('Phase A · 5 parallel lenses')

const FILES_TO_READ = [
  'D:\\Work\\Outreachos\\OutreachOs\\lib\\atlas\\mail.ts',
  'D:\\Work\\Outreachos\\OutreachOs\\app\\(app)\\mail\\actions.ts',
  'D:\\Work\\Outreachos\\OutreachOs\\app\\(app)\\mail\\MailDashboard.tsx',
  'D:\\Work\\Outreachos\\OutreachOs\\app\\(app)\\mail\\page.tsx',
]
const CONTEXT_FILES = [
  'D:\\Work\\Outreachos\\OutreachOs\\lib\\atlas\\client.ts',
  'D:\\Work\\Outreachos\\Atlas\\packages\\db\\src\\schema\\outreach.ts',
  'D:\\Work\\Outreachos\\Atlas\\packages\\db\\src\\schema\\leads.ts',
]

const FINDING_SCHEMA = {
  type: 'object',
  properties: {
    severity: { type: 'string', enum: ['critical', 'high', 'medium', 'low'] },
    file: { type: 'string' },
    where: { type: 'string' },
    issue: { type: 'string' },
    fix: { type: 'string' },
  },
  required: ['severity', 'issue', 'fix'],
}
const LENS_SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    findings: { type: 'array', items: FINDING_SCHEMA },
  },
  required: ['summary', 'findings'],
}

const LENSES = [
  {
    id: 'code',
    title: 'Code correctness & idiomatic Next/TS',
    prompt:
      `You are a senior Next.js + TypeScript code reviewer. Read these files (full content):\n${FILES_TO_READ.join('\n')}\n\nContext (Atlas schema + existing client lib):\n${CONTEXT_FILES.join('\n')}\n\nReview for: type correctness (anything that should be tighter than 'any'?), Next 14 server/client component split, React hooks usage, key prop bugs, missing await, missing loading/error states, any obvious bug. Flag every issue with severity, where, and a concrete fix.`,
  },
  {
    id: 'action-logic',
    title: 'Action board prioritization logic',
    prompt:
      `Read D:\\Work\\Outreachos\\OutreachOs\\app\\(app)\\mail\\actions.ts. Assess buildActionBoard():\n` +
      `- Are priorities (1=urgent, 2=high, 3=normal) assigned to the right kinds? handoff and bounce both 1/2?\n` +
      `- The stallThresholdMs is 14 days — is that right for cold outreach?\n` +
      `- Could the same lead appear in multiple buckets (handoff + drafts_ready + stalled) and create duplicate noise?\n` +
      `- Missing categories? E.g. 'sequence_active but mailbox disconnected', 'reply received but not yet classified', 'lead replied negative still in active sequence'\n` +
      `- Is the sort order useful (priority then newest)?\n` +
      `Also read app\\(app)\\mail\\MailDashboard.tsx to see how items render; flag any actions that should be possible from each row but aren't (e.g. "Mark handled" button missing).`,
  },
  {
    id: 'data-security',
    title: 'Supabase data access — security & scale',
    prompt:
      `Read D:\\Work\\Outreachos\\OutreachOs\\lib\\atlas\\mail.ts. Review:\n` +
      `- We use SUPABASE_SERVICE_ROLE_KEY in a server route — appropriate, but is there any risk of leaking it to the client? Are all callers server-only?\n` +
      `- The readAll pager fetches up to 500 rows per table (leads/emails). What happens when Atlas has 50k emails? The bridge org has 873+ leads already.\n` +
      `- Is the orgId filter (hardcoded fallback 135eff... bridge org) safe? What if a different org is added later?\n` +
      `- N+1 risk: getOverview calls getInbox AND getMailLeads sequentially — every page render hits Supabase ~5 times. Cache opportunity?\n` +
      `- Are joined fields (company, contactName, contactEmail) consistent across N inbound/outbound for the same lead? Could they be different per email?\n` +
      `- Atlas's emails.body field can be quite long. Are we paginating or limiting body sizes for the inbox?`,
  },
  {
    id: 'ux',
    title: 'UX / information architecture',
    prompt:
      `Read D:\\Work\\Outreachos\\OutreachOs\\app\\(app)\\mail\\MailDashboard.tsx and page.tsx. Assess from a USER perspective (founder using the dashboard every day to triage replies):\n` +
      `- Are the 4 stat cards the right ones? Anything obviously missing (open rate, reply rate, bounces this week, total queue)?\n` +
      `- Action Board ordering: priority then newest — does a 1-day-old bounce out-rank a 4-hour-old positive reply? Should it?\n` +
      `- Inbox UX: every thread collapses by default. Should positive-reply threads be auto-expanded?\n` +
      `- The "Draft reply (Phase 2)" button is disabled with a tooltip — is that the best phase-gate UX or should it be hidden?\n` +
      `- Missing affordances: filters (by sentiment, by status), pagination on inbox, "mark handled" for inbound positive that doesn't immediately stop the sequence, keyboard nav, etc.\n` +
      `- Empty states: are they actionable? E.g. when there's nothing in the queue, do we point users somewhere useful?\n` +
      `- Mobile/narrow screen: do the rows wrap usefully?`,
  },
  {
    id: 'edge-cases',
    title: 'Edge cases & failure modes',
    prompt:
      `Read D:\\Work\\Outreachos\\OutreachOs\\lib\\atlas\\mail.ts and app\\(app)\\mail\\MailDashboard.tsx. Walk through edge cases:\n` +
      `1. Atlas API is DOWN — what does /mail show? Does Stop button fail gracefully?\n` +
      `2. Supabase env vars MISSING — does the page crash or show a configured=false banner?\n` +
      `3. ZERO emails — empty state is OK, but what about the action board (5 lead drafts_ready, 0 emails — does it still work)?\n` +
      `4. An email has no leadId or contactId (orphan record) — does it render or crash?\n` +
      `5. A lead has primary_contact_id but the contact was deleted (SET NULL) — handled?\n` +
      `6. Sentiment field is a value we don't know (e.g. "spam") — does the Pill default sensibly?\n` +
      `7. body is null (some Atlas emails might have it stripped) — does the message card crash?\n` +
      `8. threadId is null for an inbound email — does groupByThread handle "solo-" buckets correctly without collisions?\n` +
      `9. Multiple emails sent at the exact same timestamp — sort stability?\n` +
      `10. The router.refresh() after an action — does the UI actually reflect the new state, or could it be stale due to Next caching?`,
  },
]

const lensResults = await parallel(
  LENSES.map((l) => () =>
    agent(
      `You are reviewer "${l.id}" — ${l.title}.\n\n${l.prompt}\n\nReturn a structured review. Be specific (file paths, line numbers if possible). Default to flagging an issue if uncertain.`,
      { label: `review:${l.id}`, phase: 'Phase A · 5 parallel lenses', schema: LENS_SCHEMA, effort: 'high' },
    )
  )
)

const allFindings = lensResults.filter(Boolean).flatMap((r) => r.findings.map((f) => ({ ...f, lens: r.summary?.slice(0, 40) })))
log(`Phase A done: ${allFindings.length} findings across ${lensResults.filter(Boolean).length} lenses`)

// Phase B — synthesize -----------------------------------------------------
phase('Phase B · Synthesize')

const SYNTH_SCHEMA = {
  type: 'object',
  properties: {
    executiveSummary: { type: 'string' },
    fixNow: { type: 'array', items: FINDING_SCHEMA, description: 'Critical + high severity. Block ship.' },
    fixSoon: { type: 'array', items: FINDING_SCHEMA, description: 'Medium severity. Phase 1.5.' },
    consider: { type: 'array', items: FINDING_SCHEMA, description: 'Low or design questions.' },
    shipDecision: { type: 'string', enum: ['ship-now', 'ship-after-fixnow', 'rework'] },
  },
  required: ['executiveSummary', 'fixNow', 'fixSoon', 'consider', 'shipDecision'],
}

const synthesis = await agent(
  `Synthesize 5 lens reviews of OutreachOS Mail Studio Phase 1 into a prioritized fix-list.\n\n` +
    `LENS RESULTS:\n${JSON.stringify(lensResults, null, 2).slice(0, 32000)}\n\n` +
    `Group by severity (critical/high = fixNow, medium = fixSoon, low = consider). Dedupe duplicates across lenses. Provide an executive summary + a shipDecision (ship-now if no critical/high; ship-after-fixnow if any critical/high but they're addressable in <1 hour; rework if foundational rethink needed).`,
  { label: 'synth:final', phase: 'Phase B · Synthesize', schema: SYNTH_SCHEMA, effort: 'high' },
)

return { lensCount: lensResults.filter(Boolean).length, findingCount: allFindings.length, synthesis, lenses: lensResults }
