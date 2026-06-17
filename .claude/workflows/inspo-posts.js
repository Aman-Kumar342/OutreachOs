export const meta = {
  name: 'inspo-posts',
  description: 'Heavy multi-agent fan-out: research LinkedIn personal-brand content for SaaS-MVP→production / multi-agent / $10k+ ICP, mine our existing LinkedIn intelligence, generate 20 ready-to-post inspo posts + Sales Nav + contractor-job playbooks, adversarially verified.',
  phases: [
    { title: 'Phase 1 · Re-ground (web + our data)', detail: '15 web research + 10 our-data miners — what works on LinkedIn for our ICP, plus everything overperforming in our existing analysis' },
    { title: 'Phase 2 · ICP + voice synthesis', detail: 'Lock the ICP language and our voice rules into one prompt brief, before any post is written' },
    { title: 'Phase 3 · Write 20 inspo posts', detail: '10 writers (one per archetype/variant) drafting outcome-led, proof-grounded, value-bomb posts' },
    { title: 'Phase 4 · Adversarial verify', detail: '5 skeptics — each post judged against ICP fit + voice + hook strength + value-payload realness; weak ones flagged or rewritten' },
    { title: 'Phase 5 · Channels playbooks', detail: 'Sales Nav + contractor-job outreach plays for the same ICP' },
  ],
}

// ---- Phase 1 · Re-ground ---------------------------------------------------
// 15 web-research agents + 10 data-mining agents (our state/linkedin-*.json),
// kicked off concurrently. Web fan-out covers what's actually working on
// LinkedIn for our ICP in 2026; data mining surfaces the strongest hooks /
// outliers / topic-mix already in our intelligence.

phase('Phase 1 · Re-ground (web + our data)')

const ICP_ONE_LINER =
  'Founders/CTOs of seed–Series A SaaS whose MVP is buckling on real production load, plus ops/automation buyers commissioning multi-agent builds. Engagements $10k–$50k+. Decision drivers: time-to-stability, real ROI, build-vs-rewrite risk.'

const WEB_RESEARCH_QUERIES = [
  // What's currently working on LinkedIn for technical founders
  '2026 LinkedIn organic content patterns technical founders multi-agent AI engineering',
  'best LinkedIn hook formulas SaaS technical founders 2026 outcome based',
  'LinkedIn content algorithm 2026 dwell time comments shares ranking',
  'LinkedIn carousel vs text post engagement 2026 technical content',
  // Buyer pain language for the ICP
  'SaaS MVP scaling problems production load common pain points founders',
  'multi-agent system production deployment problems case studies',
  'AI agency $10k $50k engagement positioning case studies B2B',
  'when to rewrite vs refactor MVP SaaS Series A',
  // Value-bomb / lead-magnet plays that earn comments
  'LinkedIn lead magnet posts that get hundreds of comments how to format',
  'comment for the framework LinkedIn engagement strategy technical creators',
  // Outreach channels (for Phase 5 too — surfacing context now)
  'LinkedIn Sales Navigator advanced boolean searches technical buyers 2026',
  'cold outreach LinkedIn DM technical founders what works 2026',
  'contractor proposal LinkedIn job posts technical agency win rate',
  // Voice / archetype calibration
  'LinkedIn build-in-public posts technical infrastructure rebuilds outcome metrics',
  'contrarian LinkedIn posts AI hype that go viral with technical credibility',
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
          sourceUrl: { type: 'string' },
          actionableForUs: { type: 'string' },
        },
        required: ['claim', 'evidence', 'actionableForUs'],
      },
    },
  },
  required: ['keyFindings'],
}

const webTasks = WEB_RESEARCH_QUERIES.map((q, i) => () =>
  agent(
    `You are researcher #${i + 1} for an outreach studio. Our ICP: ${ICP_ONE_LINER}\n\n` +
    `Research this query using web search: "${q}"\n\n` +
    `Goal: surface CONCRETE, CURRENT (2025-2026) tactics — hook formulas, post structures, value-drop patterns — that work on LinkedIn for our ICP. Avoid generic "be authentic" advice. Cite real posts/creators where possible. Return 3-6 sharp findings.`,
    { label: `web:${q.slice(0, 32)}`, phase: 'Phase 1 · Re-ground (web + our data)', schema: FINDING_SCHEMA }
  )
)

const DATA_MINING_TASKS = [
  { label: 'mine:linkedin-outliers', prompt: 'Read state/linkedin-swipe-file.json. List the TOP 10 outlier posts by multiple-of-median, with their hook (verbatim, first line only), archetype, multiple, creator, and a one-sentence "why it worked" hypothesis. Return JSON.' },
  { label: 'mine:linkedin-creators', prompt: 'Read state/linkedin-analysis.json. For each creator, return: name, median engagement, growth.rising boolean, top-3 hook openings (verbatim, first line), top-3 hashtags, dominant archetype. JSON.' },
  { label: 'mine:linkedin-topposts', prompt: 'Read state/linkedin-posts.json (and linkedin-analysis.json for context). Return the 15 biggest single posts across all creators with verbatim hook (first sentence), full topic, engagement, and date. JSON.' },
  { label: 'mine:archetypes', prompt: 'Read state/linkedin-swipe-file.json - the archetypes mapping + byArchetype counts. List every archetype with: label, count, top-2 example hooks (verbatim), and what makes that archetype work. JSON.' },
  { label: 'mine:topic-mix', prompt: 'Read state/linkedin-analysis.json. Look at topWords per creator, aggregate the top 15 topic-words across the whole peer set with counts and which archetypes use them most. JSON.' },
  { label: 'mine:proof-library', prompt: 'Read state/proof-library.json. List every proof case with: id, title, quantifiedResult, confidence, status, and one-sentence pitch angle ("for X buyer, lead with Y"). Note which ones are SaaS-MVP-relevant vs. multi-agent vs. neither. JSON.' },
  { label: 'mine:tier-defs', prompt: 'Read state/tiers.json. Return each buyer tier with monthlyLow/High, firmographic, technographic. Identify which tier(s) match our ICP ($10k+ SaaS MVP / multi-agent). JSON.' },
  { label: 'mine:existing-drafts', prompt: 'Read state/linkedin-drafts.json. List each existing draft with its hook, lane, archetype, proofRef. We need to AVOID duplicating these in the new Inspo Posts. JSON.' },
  { label: 'mine:twitter-archetypes', prompt: 'Read state/twitter-swipe-file.json. List the cross-platform archetypes (how X labels them vs LinkedIn). Any patterns that work on both platforms our ICP is on? JSON.' },
  { label: 'mine:rising-creators', prompt: 'Read state/linkedin-analysis.json. Focus only on creators where growth.rising=true. For each: what topics/hooks are driving the rise? Verbatim hook openings. JSON.' },
]

const mineTasks = DATA_MINING_TASKS.map((t) => () =>
  agent(t.prompt, { label: t.label, phase: 'Phase 1 · Re-ground (web + our data)' })
)

const grounded = await parallel([...webTasks, ...mineTasks])
const webFindings = grounded.slice(0, WEB_RESEARCH_QUERIES.length).filter(Boolean)
const ourData = grounded.slice(WEB_RESEARCH_QUERIES.length).filter(Boolean)

log(`Phase 1 done: ${webFindings.length} web research, ${ourData.length} data-mining`)

// ---- Phase 2 · ICP + voice synthesis --------------------------------------
// One synthesizer agent reads everything from Phase 1 and locks the brief that
// every post-writer in Phase 3 must follow. This is the SINGLE source of truth.

phase('Phase 2 · ICP + voice synthesis')

const BRIEF_SCHEMA = {
  type: 'object',
  properties: {
    icp: { type: 'object', properties: { primary: { type: 'string' }, secondary: { type: 'string' }, dealRange: { type: 'string' }, painLanguage: { type: 'array', items: { type: 'string' } } }, required: ['primary', 'dealRange', 'painLanguage'] },
    voiceRules: { type: 'array', items: { type: 'string' } },
    hookFormulas: { type: 'array', items: { type: 'object', properties: { formula: { type: 'string' }, example: { type: 'string' }, whenToUse: { type: 'string' } }, required: ['formula', 'example'] } },
    archetypeMix: { type: 'array', items: { type: 'object', properties: { archetype: { type: 'string' }, count: { type: 'number' }, why: { type: 'string' } }, required: ['archetype', 'count'] } },
    valuePayloads: { type: 'array', items: { type: 'string' } },
    avoidList: { type: 'array', items: { type: 'string' } },
  },
  required: ['icp', 'voiceRules', 'hookFormulas', 'archetypeMix'],
}

const brief = await agent(
  `Synthesize the brief that 10 post-writers will follow. ICP confirmed by founder: ${ICP_ONE_LINER}\n\n` +
    `Inputs (read these as JSON-text findings, integrate them):\n\n` +
    `Web research (15 searches):\n${JSON.stringify(webFindings).slice(0, 18000)}\n\n` +
    `Our data (10 mines):\n${JSON.stringify(ourData).slice(0, 18000)}\n\n` +
    `Produce a brief with:\n` +
    `1. ICP refinement: primary buyer, secondary buyer, deal range, exact PAIN LANGUAGE this buyer actually uses (from research, not invented).\n` +
    `2. Voice rules: outcome-led, no hype, proof-grounded. Pull from our existing styleRules in state/linkedin-drafts.json + cross-check with what overperforms.\n` +
    `3. 6-10 hook formulas with examples. Each must come from real outliers (ours) or current LinkedIn winners (web).\n` +
    `4. Archetype mix for 20 posts: how many of each (proof-drops, contrarians, teardowns, value-bombs, build-in-public, listicles, personal stories). Total must sum to 20.\n` +
    `5. Value-payload menu: realistic artifacts we could offer ("comment STACK for the multi-agent starter we use", "DM SCALE for the SaaS scale checklist") — generic enough that the founder can wire actual assets later.\n` +
    `6. AvoidList: specific anti-patterns from research (em-dashes, "10x", "revolutionary", "transformation", emoji-spam, fake humility).\n`,
  { label: 'brief:synthesize', phase: 'Phase 2 · ICP + voice synthesis', schema: BRIEF_SCHEMA, effort: 'high' }
)

log(`Brief locked: ${brief.archetypeMix?.length ?? 0} archetypes, ${brief.hookFormulas?.length ?? 0} hook formulas`)

// ---- Phase 3 · Write 20 inspo posts ---------------------------------------
// 10 writer agents (each writes 2 posts) so we get diversity of voice while
// all following the same brief. Each post must cite either a real proof case
// or a real outlier hook from our data.

phase('Phase 3 · Write 20 inspo posts')

const POST_SCHEMA = {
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
          chars: { type: 'number' },
          cta: { type: 'string' },
          valuePayloadCue: { type: 'string' },
          proofRef: { type: 'string' },
          modeledOnHook: { type: 'string' },
          goodFit: { type: 'string' },
          notAFit: { type: 'string' },
          suggestedHashtags: { type: 'array', items: { type: 'string' } },
        },
        required: ['id', 'archetype', 'hook', 'body', 'cta', 'goodFit', 'notAFit'],
      },
    },
  },
  required: ['posts'],
}

const WRITER_SLOTS = [
  { id: 'w1', focus: 'proof-drops (SaaS rebuild outcomes — real numbers from proof-library)', count: 3 },
  { id: 'w2', focus: 'proof-drops (multi-agent automation outcomes — claims/intake/triage)', count: 2 },
  { id: 'w3', focus: 'contrarians on MVP-vs-production / "AI problem is a production problem"', count: 2 },
  { id: 'w4', focus: 'contrarians on $10k+ pricing, outcome-based pricing vs hourly', count: 2 },
  { id: 'w5', focus: 'build-in-public teardowns (multi-agent architecture, traceable to a real proof case)', count: 2 },
  { id: 'w6', focus: 'value-bomb / lead-magnet posts ("comment STACK for the …") — must reference a realistic artifact', count: 3 },
  { id: 'w7', focus: 'listicles / numbered playbooks (productization test, scaling checklist)', count: 2 },
  { id: 'w8', focus: 'personal-story / behind-the-scenes (delivery experience, hard lessons)', count: 2 },
  { id: 'w9', focus: 'high-comment hooks (clarifying question + value drop in comments)', count: 1 },
  { id: 'w10', focus: 'signal-led GTM posts (buying signals, who buys multi-agent builds)', count: 1 },
]

const writerTasks = WRITER_SLOTS.map((slot, i) => () =>
  agent(
    `You are writer #${i + 1}. Write ${slot.count} LinkedIn posts in this lane: ${slot.focus}.\n\n` +
      `MANDATORY BRIEF (every post must follow this):\n${JSON.stringify(brief)}\n\n` +
      `EVIDENCE YOU MUST GROUND IN (do not invent numbers — pull from these):\n${JSON.stringify(ourData).slice(0, 14000)}\n\n` +
      `RULES:\n` +
      `- Every claim with a number MUST cite a proof-library case by id (proofRef field). If you can't, the post is contrarian/opinion/value-bomb (no number).\n` +
      `- Hook = the first line of the post, ≤15 words, pattern-interrupt or outcome-led. Model it on a real outlier hook from our data when possible (modeledOnHook field = verbatim source).\n` +
      `- Body: short lines, line breaks between thoughts, LinkedIn-native. Voice = ours per the brief.\n` +
      `- CTA: must reward engagement. Either a clarifying question OR a "comment X for Y" value drop. valuePayloadCue field describes the artifact ("multi-agent starter repo", "SaaS scale checklist PDF").\n` +
      `- 2 posts may be carousel-ready (note in cta).\n` +
      `- id format: "ip-${slot.id}-1", "ip-${slot.id}-2", ...\n` +
      `- Reject and rewrite any post that uses: em-dashes, "10x", "revolutionary", "seamless", "transformation", "game-changer", "leveraging", or generic AI hype.\n` +
      `Return ${slot.count} posts.`,
    { label: `write:${slot.id}-${slot.focus.slice(0, 28)}`, phase: 'Phase 3 · Write 20 inspo posts', schema: POST_SCHEMA, effort: 'high' }
  )
)

const writerOutputs = await parallel(writerTasks)
const allPosts = writerOutputs.filter(Boolean).flatMap((o) => o.posts || [])
log(`Phase 3 done: ${allPosts.length} posts drafted (target 20)`)

// ---- Phase 4 · Adversarial verify -----------------------------------------
// Pipeline: each post is judged by 5 lenses concurrently. A post needs majority
// (3+ of 5 verdicts) to be "real=true" to ship. Failures get a rewrite reason.

phase('Phase 4 · Adversarial verify')

const VERDICT_SCHEMA = {
  type: 'object',
  properties: {
    pass: { type: 'boolean' },
    confidence: { type: 'string', enum: ['low', 'medium', 'high'] },
    issue: { type: 'string' },
    fix: { type: 'string' },
  },
  required: ['pass', 'confidence'],
}

const LENSES = [
  { id: 'icp', prompt: 'Does this post land specifically with our ICP (founders/CTOs of seed–Series A SaaS in production-pain, or buyers commissioning $10k+ multi-agent builds)? Generic founder-content fails. Reject if it could be from any AI influencer.' },
  { id: 'voice', prompt: 'Does this match our voice rules? No em-dashes, no "10x"/"revolutionary"/"transformation"/"seamless"/"game-changer", no hype, outcome-led, short lines. Reject if hyped.' },
  { id: 'hook', prompt: 'Is the hook a true pattern-interrupt in <15 words that an ICP scroller stops on? Reject if it reads like a generic LinkedIn opener ("Here are 5 things I learned…", "Hot take:…", emoji-laden).' },
  { id: 'proof', prompt: 'Every numeric claim must reference a proof-library case (proofRef set). Reject if it cites a number with no proofRef, or if proofRef does not exist in state/proof-library.json (read it to verify).' },
  { id: 'value', prompt: 'Does the CTA earn comments/saves the way the user wants? "Comment X for Y" posts need a CONCRETE, deliverable artifact (the founder can ship it). Generic "thoughts?" CTAs fail. Lead-magnet posts without a real payload cue fail.' },
]

const verified = await pipeline(
  allPosts,
  (post) =>
    parallel(
      LENSES.map((l) => () =>
        agent(
          `Adversarially review this LinkedIn post via the "${l.id}" lens. Default to pass:false if uncertain.\n\nLENS: ${l.prompt}\n\nPOST:\n${JSON.stringify(post, null, 2)}\n\nReturn pass true/false, confidence, and (if pass=false) the specific issue + a fix.`,
          { label: `verify:${l.id}:${post.id}`, phase: 'Phase 4 · Adversarial verify', schema: VERDICT_SCHEMA }
        )
      )
    ).then((verdicts) => {
      const v = (verdicts || []).filter(Boolean)
      const passes = v.filter((x) => x.pass).length
      const issues = v.filter((x) => !x.pass).map((x) => `${x.issue ?? '?'} → ${x.fix ?? ''}`)
      return { ...post, verifyPasses: passes, verifyTotal: v.length, verifyIssues: issues, verified: passes >= 3 }
    })
)

const shippable = verified.filter(Boolean).filter((p) => p.verified)
const needsWork = verified.filter(Boolean).filter((p) => !p.verified)
log(`Phase 4 done: ${shippable.length} shippable, ${needsWork.length} need rewrite`)

// One rewrite pass for the failures (rather than dropping them).
let rewritten = []
if (needsWork.length > 0) {
  rewritten = (await parallel(
    needsWork.map((p) => () =>
      agent(
        `Rewrite this LinkedIn post to fix every reviewer issue, keeping the same id/archetype/proofRef. Brief:\n${JSON.stringify(brief)}\n\nORIGINAL POST:\n${JSON.stringify(p, null, 2)}\n\nISSUES TO FIX:\n${(p.verifyIssues || []).join('\n')}\n\nReturn ONE corrected post matching the same schema.`,
        { label: `rewrite:${p.id}`, phase: 'Phase 4 · Adversarial verify', schema: { type: 'object', properties: { posts: { type: 'array', items: POST_SCHEMA.properties.posts.items } }, required: ['posts'] }, effort: 'high' }
      )
    )
  )).filter(Boolean).flatMap((o) => o.posts || [])
}

const finalPosts = [...shippable, ...rewritten]
log(`Final posts: ${finalPosts.length}`)

// ---- Phase 5 · Channels playbooks (separate sub-section) ------------------
// Sales Nav + contractor-job-app outreach, scoped to the same ICP, in parallel.

phase('Phase 5 · Channels playbooks')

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
          filters: { type: 'object' },
          why: { type: 'string' },
        },
        required: ['name', 'booleanQuery', 'why'],
      },
    },
    signalTriggers: { type: 'array', items: { type: 'string' } },
    firstTouchTemplates: { type: 'array', items: { type: 'object', properties: { trigger: { type: 'string' }, message: { type: 'string' } }, required: ['trigger', 'message'] } },
    cadence: { type: 'array', items: { type: 'string' } },
  },
  required: ['savedSearches', 'firstTouchTemplates'],
}

const JOB_APP_SCHEMA = {
  type: 'object',
  properties: {
    targetJobTitles: { type: 'array', items: { type: 'string' } },
    redFlagsToSkip: { type: 'array', items: { type: 'string' } },
    positioning: { type: 'string' },
    proposalTemplate: { type: 'string' },
    portfolioAngle: { type: 'string' },
    pricingScript: { type: 'string' },
  },
  required: ['targetJobTitles', 'proposalTemplate', 'positioning'],
}

const [salesNav, jobApp] = await parallel([
  () =>
    agent(
      `Build a LinkedIn Sales Navigator playbook for this ICP: ${ICP_ONE_LINER}\n\n` +
        `Use the web findings about Sales Nav 2026:\n${JSON.stringify(webFindings.filter((f) => f && JSON.stringify(f).toLowerCase().includes('sales nav'))).slice(0, 8000)}\n\n` +
        `Produce: 4-6 saved searches (boolean strings + filter list — job titles, company size, geography, intent signals), 6-8 signal triggers worth saving alerts on (raises, hires, posts), 4 first-touch DM templates per trigger (≤2 short paras, no pitch in msg 1), and a 4-step cadence (day offsets). Anchor everything to OUR ICP and OUR offer.`,
      { label: 'channels:sales-nav', phase: 'Phase 5 · Channels playbooks', schema: SALES_NAV_SCHEMA, effort: 'high' }
    ),
  () =>
    agent(
      `Build a contractor-style "apply to LinkedIn job posts as a contractor" playbook for this ICP: ${ICP_ONE_LINER}\n\n` +
        `Use the web findings about contractor outreach via LinkedIn job posts:\n${JSON.stringify(webFindings.filter((f) => f && JSON.stringify(f).toLowerCase().includes('contractor'))).slice(0, 6000)}\n\n` +
        `Produce: target job titles to watch (where the buyer is actually hiring someone to do what we sell), red flags to skip (in-house, location-locked, etc), positioning (why contract > FTE for the prospect), a copy-paste proposal template referencing one of our proof cases, portfolio angle, and a pricing script that anchors to $10k+ outcome-priced engagements.`,
      { label: 'channels:contractor-jobs', phase: 'Phase 5 · Channels playbooks', schema: JOB_APP_SCHEMA, effort: 'high' }
    ),
])

// ---- Final assembly --------------------------------------------------------

const result = {
  generatedAt: 'INJECT_AT_HARNESS_TIME',
  icp: brief.icp,
  voiceRules: brief.voiceRules,
  hookFormulas: brief.hookFormulas,
  archetypeMix: brief.archetypeMix,
  valuePayloads: brief.valuePayloads,
  avoidList: brief.avoidList,
  approvalGate: 'Every post is status:draft. Numeric claims must point at a proof-library case (proofRef). Value-payload posts ("comment X for Y") need a REAL artifact to deliver — wire that before posting or the gate fails.',
  posts: finalPosts,
  channels: { salesNav, jobApp },
  meta: {
    counts: {
      webResearch: webFindings.length,
      ourDataMines: ourData.length,
      writers: WRITER_SLOTS.length,
      shippablePosts: shippable.length,
      rewrittenPosts: rewritten.length,
      finalPosts: finalPosts.length,
    },
  },
}

return result
