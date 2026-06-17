export const meta = {
  name: 'mail-phase2-build-review',
  description: 'Adversarial review of the Phase 2 mail build: IMAP reply poller, Prospeo provider, reply-routing refactor (regression risk to Gmail poller), Outbox/Mailboxes UI, Smartlead register flow. 6 lenses + synthesis.',
  phases: [
    { title: 'Phase A · 6 parallel lenses', detail: 'IMAP correctness · Gmail-poller regression · Prospeo · OutreachOS UI/data · security · edge cases' },
    { title: 'Phase B · Synthesize', detail: 'Prioritized fix-list + ship decision' },
  ],
}

phase('Phase A · 6 parallel lenses')

const A = 'D:\\Work\\Outreachos\\Atlas\\apps\\api\\src'
const O = 'D:\\Work\\Outreachos\\OutreachOs'

const FINDING = {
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
const LENS_SCHEMA = { type: 'object', properties: { summary: { type: 'string' }, findings: { type: 'array', items: FINDING } }, required: ['summary', 'findings'] }

const LENSES = [
  {
    id: 'imap-correctness',
    prompt:
      `Review the new IMAP reply poller for SMTP (Smartlead) mailboxes. Read:\n` +
      `${A}\\outreach\\imap-reply-poll.service.ts\n${A}\\sending\\imap-client.ts\n` +
      `Compare against the Gmail equivalent: ${A}\\outreach\\reply-poll.service.ts\n\n` +
      `Check: (1) reply matching — we match inbox messages to sent threads by In-Reply-To/References vs outreach_sequence_state.threadId (the Message-ID nodemailer returned). Is the normalization (strip angle brackets) consistent on BOTH sides? (2) dedup by providerMessageId correct? (3) what if simpleParser returns no messageId (we fallback to imap-<uid> — collision risk across mailboxes?) (4) IMAP connection lifecycle — are connections always closed (logout) even on throw? (5) the imap host derivation (smtp.->imap.) — robust? (6) does a per-mailbox IMAP failure isolate correctly (not abort other mailboxes / Gmail)? (7) search by date then slice tail — could it miss replies older than sinceDays in long sequences? (8) any infinite-loop / unbounded-fetch risk on a large inbox?`,
  },
  {
    id: 'gmail-regression',
    prompt:
      `I refactored the Gmail reply poller to extract its routing block into a shared ReplyRoutingService. Verify NO regression. Read:\n` +
      `${A}\\outreach\\reply-poll.service.ts (refactored)\n${A}\\outreach\\reply-routing.service.ts (extracted)\n\n` +
      `Check: (1) the extracted routeReply() is behaviorally IDENTICAL to the original inline block (stop sequence, latest-sentiment query, positive→handoff+task, negative→closed_lost, neutral→replied)? (2) is the SequenceService dependency correctly injected in the new service? (3) did removing 'sequence' + 'desc' imports from reply-poll.service.ts leave anything broken? (4) DI: ReplyRoutingService is registered in outreach.module.ts providers — confirm. (5) any behavior that was in the old block but lost in extraction?`,
  },
  {
    id: 'prospeo',
    prompt:
      `Review the new Prospeo enrichment provider. Read:\n` +
      `${A}\\enrichment\\providers\\prospeo.provider.ts\n` +
      `Compare to ${A}\\enrichment\\providers\\hunter.provider.ts and the interface ${A}\\enrichment\\contact-provider.ts\n\n` +
      `Check: (1) Prospeo's REAL API — is POST api.prospeo.io/domain-search with X-KEY header and body {company, limit} correct? Is the response field path (response.email_list / emails / results) right, or am I guessing? (2) email-verifier endpoint + status mapping (VERIFIED/ACCEPT_ALL/etc → valid/risky/invalid/unknown) accurate? (3) graceful degradation — inert when no key? (4) the waterfall position (after hunter, before apollo) sensible cost-wise? (5) does enrichment.service.ts call verifyEmail on prospeo, or only hunter? (read it) Should prospeo emails also get verified?`,
  },
  {
    id: 'outreachos-ui',
    prompt:
      `Review the OutreachOS Mail Studio additions. Read:\n` +
      `${O}\\app\\(app)\\mail\\outbox\\page.tsx\n${O}\\app\\(app)\\mail\\outbox\\OutboxView.tsx\n` +
      `${O}\\app\\(app)\\mail\\mailboxes\\page.tsx\n${O}\\app\\(app)\\mail\\mailboxes\\AddMailboxForm.tsx\n` +
      `${O}\\lib\\atlas\\mail.ts (getMailboxes)\n\n` +
      `Check: (1) Outbox merge — pipeline leads joined with offers by raw Atlas leadId. The offer store says keyed by "atlas-<uuid>" in one comment but the join uses raw uuid — is the key consistent? (2) send-readiness gating (needs offer/draft/email → ready) correct + does "Approve & send" call the right endpoint? (3) the offer-only rows fallback — does it render sanely? (4) AddMailboxForm — validation, error display, does it default user to fromEmail correctly? (5) any React key warnings, missing loading states, or N+1 fetches? (6) does the Outbox degrade gracefully if Atlas is down (pipeline throws)?`,
  },
  {
    id: 'security',
    prompt:
      `Security review of the mail build. Read:\n` +
      `${O}\\lib\\atlas\\mail.ts\n${O}\\app\\api\\atlas\\add-mailbox\\route.ts\n${A}\\sending\\sending-account.service.ts (addSmtp + smtpConfig)\n${A}\\sending\\imap-client.ts\n\n` +
      `Check: (1) SMTP/IMAP passwords — encrypted at rest in Atlas (encStr)? Never logged? The add-mailbox flow passes pass through OutreachOS→Atlas — is it ever persisted or logged in OutreachOS? (2) service-role key usage in mail.ts — server-only, never shipped to client? (3) the add-mailbox OutreachOS route — any auth on it? (it proxies to Atlas which requires JWT — but is the OutreachOS route itself open to anyone who can reach localhost:3000?) (4) imap-client error messages — could they leak the password into sending_accounts.lastError? (5) ATLAS_BRIDGE_ORG_ID hardcoded fallback removed — confirm.`,
  },
  {
    id: 'edge-cases',
    prompt:
      `Edge-case walkthrough of the reply pipeline. Read ${A}\\outreach\\imap-reply-poll.service.ts and ${A}\\outreach\\reply-routing.service.ts.\n\n` +
      `Walk through: (1) a prospect replies from a DIFFERENT address than we sent to — In-Reply-To still matches our Message-ID, so we catch it. Good? (2) two leads accidentally share a threadId (Message-ID collision) — what happens? (3) the same reply lands in two mailboxes' inboxes (CC) — double-recorded? (4) classifier throws mid-loop — is the inbound email still recorded / sequence still routed? (5) routeReply called twice for the same lead (two fresh replies in one poll) — idempotent? duplicate handoff tasks? (6) a reply arrives but the sequence already 'stopped' — we filter ne(status,'stopped'), so we'd miss it. Is that the right call or do late replies get dropped? (7) IMAP returns thousands of inbox messages — performance / memory?`,
  },
]

const results = await parallel(LENSES.map((l) => () =>
  agent(`You are reviewer "${l.id}". Read the files and review rigorously. Default to flagging if uncertain.\n\n${l.prompt}\n\nReturn structured findings with severity + concrete fixes.`,
    { label: `review:${l.id}`, phase: 'Phase A · 6 parallel lenses', schema: LENS_SCHEMA, effort: 'high' })
))

const all = results.filter(Boolean)
log(`Phase A done: ${all.reduce((n, r) => n + r.findings.length, 0)} findings across ${all.length} lenses`)

phase('Phase B · Synthesize')

const SYNTH = {
  type: 'object',
  properties: {
    executiveSummary: { type: 'string' },
    fixNow: { type: 'array', items: FINDING },
    fixSoon: { type: 'array', items: FINDING },
    consider: { type: 'array', items: FINDING },
    shipDecision: { type: 'string', enum: ['ship-now', 'ship-after-fixnow', 'rework'] },
  },
  required: ['executiveSummary', 'fixNow', 'fixSoon', 'consider', 'shipDecision'],
}

const synth = await agent(
  `Synthesize 6 lens reviews of the Phase 2 mail build into a prioritized fix-list. Dedupe across lenses. critical/high → fixNow, medium → fixSoon, low → consider. Give a shipDecision (ship-now if no critical/high; ship-after-fixnow if high items are <1hr each; rework if foundational).\n\nLENS RESULTS:\n${JSON.stringify(all, null, 2).slice(0, 36000)}`,
  { label: 'synth', phase: 'Phase B · Synthesize', schema: SYNTH, effort: 'high' }
)

return { findingCount: all.reduce((n, r) => n + r.findings.length, 0), synthesis: synth, lenses: all }
