/**
 * Heuristic hard/soft bounce detection for inbound messages (DSNs / NDRs).
 *
 * SMTP bounces arrive as a normal inbound message from a mailer-daemon, usually
 * carrying In-Reply-To / References to the original send (so the pollers still
 * match it to the lead). We classify it as a bounce BEFORE the LLM sentiment
 * pass so it sets emails.status='bounced' — the one signal the bounce
 * circuit-breaker reads — instead of being mislabelled a neutral/auto reply.
 */

const BOUNCE_SENDERS = [
  "mailer-daemon",
  "postmaster",
  "mail delivery subsystem",
  "maildeliverysystem",
  "no-reply.bounces",
  "bounce",
];

const BOUNCE_SUBJECTS = [
  "undeliverable",
  "delivery status notification",
  "delivery has failed",
  "delivery failure",
  "delivery incomplete",
  "failure notice",
  "mail delivery failed",
  "returned mail",
  "undelivered mail returned",
  "message not delivered",
  "could not be delivered",
  "address not found",
];

// Body markers: SMTP perm-failure codes + common phrasings. Kept conservative to
// avoid flagging a human who merely quotes one of these phrases.
const BOUNCE_BODY = [
  "550 5.1.1",
  "status: 5.1.1",
  "550 5.1.0",
  "551 5.1.1",
  "user unknown",
  "recipient address rejected",
  "does not exist",
  "no such user",
  "mailbox unavailable",
  "address rejected",
];

export function isBounceMessage(input: { from?: string | null; subject?: string | null; body?: string | null }): boolean {
  const from = (input.from ?? "").toLowerCase();
  const subject = (input.subject ?? "").toLowerCase();
  const body = (input.body ?? "").toLowerCase();

  const fromHit = BOUNCE_SENDERS.some((s) => from.includes(s));
  const subjectHit = BOUNCE_SUBJECTS.some((s) => subject.includes(s));
  // Sender alone is the strongest signal; otherwise require a subject OR body DSN marker.
  if (fromHit && (subjectHit || BOUNCE_BODY.some((b) => body.includes(b)))) return true;
  if (fromHit && subject.includes("delivery")) return true;
  // No daemon sender but an unambiguous DSN subject + a hard-failure body marker.
  if (subjectHit && BOUNCE_BODY.some((b) => body.includes(b))) return true;
  return false;
}
