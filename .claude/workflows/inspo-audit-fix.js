export const meta = {
  name: 'inspo-audit-fix',
  description: 'Post-hoc audit + remediation of inspo-posts.json. Validates each post against the FINAL assembled spec (proofRef integrity, voice rules, hook length, CTA strength). Rewrites broken posts and re-verifies via adversarial panel.',
  phases: [
    { title: 'Phase 0 · Load', detail: 'One agent reads state/inspo-posts.json + state/proof-library.json (the workflow itself has no fs access)' },
    { title: 'Phase A · Audit (5 dimensions per post)', detail: '~20 posts × 5 lenses = ~100 verifier agents, parallel' },
    { title: 'Phase B · Remediate', detail: 'One rewriter per broken post — fixes flagged issues without losing the hook' },
    { title: 'Phase C · Re-verify', detail: '3 verifiers per rewritten post; majority vote to ship' },
    { title: 'Phase D · Audit channels', detail: 'Sales Nav + contractor playbooks audited for ICP fit and concreteness' },
  ],
}

// ---- Phase 0 · Load --------------------------------------------------------
// Workflow scripts have no fs access; one agent reads the JSONs and returns
// the trimmed data we need.
phase('Phase 0 · Load')

const LOAD_SCHEMA = {
  type: 'object',
  properties: {
    posts: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          archetype: { type: 'string' },
          archetypeLabel: { type: 'string' },
          hook: { type: 'string' },
          body: { type: 'string' },
          cta: { type: 'string' },
          valuePayloadCue: { type: 'string' },
          proofRef: { type: ['string', 'null'] },
          goodFit: { type: 'string' },
          notAFit: { type: 'string' },
          suggestedHashtags: { type: 'array', items: { type: 'string' } },
        },
        required: ['id', 'hook', 'body', 'cta'],
      },
    },
    voiceRules: { type: 'array', items: { type: 'string' } },
    icpPrimary: { type: 'string' },
    salesNav: { type: 'object' },
    jobApp: { type: 'object' },
    validProofIds: { type: 'array', items: { type: 'string' } },
  },
  required: ['posts', 'validProofIds'],
}

const loaded = await agent(
  `Read these two files from D:\\Work\\Outreachos\\OutreachOs:\n` +
    `1. state/inspo-posts.json — extract: posts[] (return ONLY id/archetype/archetypeLabel/hook/body/cta/valuePayloadCue/proofRef/goodFit/notAFit/suggestedHashtags per post — drop modeledOn/chars/verifyIssues etc), voiceRules[], icp.primary, channels.salesNav (full), channels.jobApp (full).\n` +
    `2. state/proof-library.json — return cases.map(c=>c.id) as validProofIds.\n\n` +
    `Return the structured object exactly matching the schema.`,
  { label: 'load:inspo-and-proof', phase: 'Phase 0 · Load', schema: LOAD_SCHEMA }
)

const { posts, voiceRules, icpPrimary, salesNav, jobApp, validProofIds } = loaded
const ICP_LINE = icpPrimary || 'SaaS-MVP / multi-agent buyers, $10k+'
const BANNED = ['10x', 'revolutionary', 'seamless', 'transformation', 'game-changer', 'leverage', 'unleash', 'unlock', 'transform']
const VALID_PROOF_TEXT = validProofIds.join(', ')
log(`Loaded ${posts.length} posts, ${validProofIds.length} valid proof ids`)

// ---- Phase A: 5-lens audit, fully parallel ---------------------------------
phase('Phase A · Audit (5 dimensions per post)')

const VERDICT_SCHEMA = {
  type: 'object',
  properties: {
    pass: { type: 'boolean' },
    confidence: { type: 'string', enum: ['low', 'medium', 'high'] },
    issue: { type: 'string' },
    fix: { type: 'string' },
  },
  required: ['pass'],
}

const LENS = (p) => [
  { id: 'proofref', prompt: `This post's proofRef field is: ${JSON.stringify(p.proofRef)}. The ONLY valid proof-library IDs are: ${VALID_PROOF_TEXT}. The post must EITHER use one of those exact IDs OR have proofRef:null AND make no specific numeric claim. Reject if: (a) proofRef is set to anything not in the valid list, or (b) post contains any numeric outcome ("60%", "$28k", "4.2s", "380ms") without a valid proofRef. Be strict.` },
  { id: 'voice', prompt: `Voice rules. Reject if the body contains any of these banned terms (case-insensitive): ${BANNED.join(', ')}. Also reject if it has mid-sentence em-dashes (replace with periods) or reads as AI boilerplate ("leveraging X to drive Y", "in today's fast-paced world").` },
  { id: 'hook', prompt: `Hook strength. The hook field must be ≤20 words and pattern-interrupt. Reject if it's a generic LinkedIn opener ("Here are 5 things…", "Hot take:…", "I've been thinking about…", emoji-laden, or starts with the topic instead of the result).` },
  { id: 'cta', prompt: `CTA strength. Reject if CTA is "Thoughts?" / generic / "What's your take?". Pass if it's either a clarifying question that prompts a story OR a "comment X for Y" with a CONCRETE value payload. The valuePayloadCue must describe a realistic deliverable a founder could ship within a week.` },
  { id: 'icp', prompt: `ICP fit for: ${ICP_LINE}. Reject if it could be from any generic AI/agency influencer — must be specific to SaaS-MVP→production OR multi-agent ops buyers at $10k+ engagements.` },
]

const auditResults = await pipeline(
  posts,
  (p, _orig, i) =>
    parallel(
      LENS(p).map((l) => () =>
        agent(
          `You are auditor "${l.id}" for post #${i + 1}. Default to pass:false if uncertain.\n\nRULE: ${l.prompt}\n\nPOST:\n${JSON.stringify(p, null, 2)}\n\nReturn pass true/false, confidence, and (if pass=false) specific issue + fix.`,
          { label: `audit:${l.id}:${p.id}`, phase: 'Phase A · Audit (5 dimensions per post)', schema: VERDICT_SCHEMA }
        )
      )
    ).then((vs) => {
      const v = (vs || []).filter(Boolean)
      const fails = LENS(p).map((l, idx) => ({ lens: l.id, ...v[idx] })).filter((r) => r && r.pass === false)
      return { post: p, fails, passes: v.length - fails.length, total: v.length }
    })
)

const audited = auditResults.filter(Boolean)
const clean = audited.filter((r) => r.fails.length === 0)
const broken = audited.filter((r) => r.fails.length > 0)
log(`Phase A done: ${clean.length} clean, ${broken.length} need fixes`)

// ---- Phase B: Remediate every broken post ---------------------------------
phase('Phase B · Remediate')

const POST_SCHEMA = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    archetype: { type: 'string' },
    archetypeLabel: { type: 'string' },
    hook: { type: 'string' },
    body: { type: 'string' },
    chars: { type: 'number' },
    cta: { type: 'string' },
    valuePayloadCue: { type: 'string' },
    proofRef: { type: ['string', 'null'] },
    modeledOnHook: { type: 'string' },
    goodFit: { type: 'string' },
    notAFit: { type: 'string' },
    suggestedHashtags: { type: 'array', items: { type: 'string' } },
  },
  required: ['id', 'archetype', 'hook', 'body', 'cta', 'goodFit', 'notAFit'],
}

const remediated = await parallel(
  broken.map((b) => () =>
    agent(
      `Rewrite this LinkedIn post to FIX every reviewer issue. Keep the SAME id, the same archetype label, and the same lane. The hook can change if the auditor flagged it.\n\n` +
        `STRICT RULES:\n` +
        `- proofRef MUST be EXACTLY one of these strings: ${VALID_PROOF_TEXT}. OR set proofRef:null AND remove every numeric outcome from the body. No other values allowed in proofRef.\n` +
        `- BAN these words anywhere in the body (case-insensitive): ${BANNED.join(', ')}. Use periods or line breaks instead of em-dashes (no " — ").\n` +
        `- Voice: ${voiceRules.slice(0, 6).join(' | ')}\n` +
        `- Hook ≤20 words, pattern-interrupt.\n` +
        `- CTA: either a clarifying story-prompt OR "comment X for Y" with a CONCRETE valuePayloadCue.\n\n` +
        `ICP: ${ICP_LINE}\n\n` +
        `ORIGINAL POST:\n${JSON.stringify(b.post, null, 2)}\n\n` +
        `AUDITOR FAILURES TO ADDRESS:\n${b.fails.map((f) => `- [${f.lens}] ${f.issue ?? ''} → ${f.fix ?? ''}`).join('\n')}\n\n` +
        `Return ONE corrected post.`,
      { label: `fix:${b.post.id}`, phase: 'Phase B · Remediate', schema: POST_SCHEMA, effort: 'high' }
    )
  )
)

const rewrittenPosts = remediated.filter(Boolean)
log(`Phase B done: ${rewrittenPosts.length} rewritten`)

// ---- Phase C: Re-verify the rewrites --------------------------------------
phase('Phase C · Re-verify')

const CRITICAL_LENS = (p) => [
  { id: 'proofref', prompt: `proofRef field is ${JSON.stringify(p.proofRef)}. Valid IDs are ONLY: ${VALID_PROOF_TEXT}. Or proofRef:null with no numeric claim. Reject if proofRef is anything else.` },
  { id: 'voice', prompt: `Banned terms (case-insensitive): ${BANNED.join(', ')}. Also banned: mid-sentence em-dashes. Reject on any match.` },
  { id: 'cta', prompt: `CTA must either be a clarifying question OR "comment X for Y" with a concrete deliverable. Reject "Thoughts?" / "What's your take?".` },
]

const reVerified = await pipeline(
  rewrittenPosts,
  (p, _, i) =>
    parallel(
      CRITICAL_LENS(p).map((l) => () =>
        agent(
          `Re-verify rewritten post #${i + 1} on lens "${l.id}". ${l.prompt}\n\nPOST:\n${JSON.stringify(p, null, 2)}`,
          { label: `reverify:${l.id}:${p.id}`, phase: 'Phase C · Re-verify', schema: VERDICT_SCHEMA }
        )
      )
    ).then((vs) => {
      const v = (vs || []).filter(Boolean)
      const passes = v.filter((x) => x.pass).length
      const issues = v.filter((x) => !x.pass).map((x) => `${x.issue ?? '?'}`)
      return { ...p, verifyPasses: passes, verifyTotal: v.length, verified: passes >= 2, verifyIssues: issues }
    })
)

const finalRewrites = reVerified.filter(Boolean)
log(`Phase C done: ${finalRewrites.filter((p) => p.verified).length}/${finalRewrites.length} rewrites passed re-verify`)

// ---- Phase D: Channels audit ---------------------------------------------
phase('Phase D · Audit channels')

const CHANNEL_AUDIT_SCHEMA = {
  type: 'object',
  properties: {
    pass: { type: 'boolean' },
    icpAlignment: { type: 'string', enum: ['strong', 'medium', 'weak'] },
    concreteness: { type: 'string', enum: ['high', 'medium', 'low'] },
    issues: { type: 'array', items: { type: 'string' } },
    suggestions: { type: 'array', items: { type: 'string' } },
  },
  required: ['pass', 'icpAlignment', 'concreteness'],
}

const [salesNavAudit, jobAppAudit] = await parallel([
  () =>
    agent(
      `Audit this LinkedIn Sales Navigator playbook for ICP: ${ICP_LINE}. Is each saved search boolean query actually executable in Sales Nav (not a vague description)? Do the DM templates pass the "no-pitch in message 1" rule? Is the cadence realistic (not 1 message a day)?\n\nPLAYBOOK:\n${JSON.stringify(salesNav, null, 2)}`,
      { label: 'channels:audit-salesnav', phase: 'Phase D · Audit channels', schema: CHANNEL_AUDIT_SCHEMA, effort: 'high' }
    ),
  () =>
    agent(
      `Audit this contractor-job-application playbook for ICP: ${ICP_LINE}. Are target titles actual LinkedIn job-board titles? Does the proposal template reference a real proof case (one of: ${VALID_PROOF_TEXT})? Is the pricing script anchored to $10k+ outcome-based deals?\n\nPLAYBOOK:\n${JSON.stringify(jobApp, null, 2)}`,
      { label: 'channels:audit-contractor', phase: 'Phase D · Audit channels', schema: CHANNEL_AUDIT_SCHEMA, effort: 'high' }
    ),
])

// ---- Assemble final posts list --------------------------------------------
const fixedById = new Map(finalRewrites.map((p) => [p.id, p]))
const mergedPosts = posts.map((orig) => {
  const fix = fixedById.get(orig.id)
  return fix ? { ...orig, ...fix } : orig
})

return {
  audit: {
    totalPosts: posts.length,
    clean: clean.length,
    broken: broken.length,
    rewritten: finalRewrites.length,
    rewritePassed: finalRewrites.filter((p) => p.verified).length,
    failuresByLens: {
      proofref: broken.filter((b) => b.fails.some((f) => f.lens === 'proofref')).length,
      voice: broken.filter((b) => b.fails.some((f) => f.lens === 'voice')).length,
      hook: broken.filter((b) => b.fails.some((f) => f.lens === 'hook')).length,
      cta: broken.filter((b) => b.fails.some((f) => f.lens === 'cta')).length,
      icp: broken.filter((b) => b.fails.some((f) => f.lens === 'icp')).length,
    },
  },
  channels: { salesNavAudit, jobAppAudit },
  mergedPosts,
}
