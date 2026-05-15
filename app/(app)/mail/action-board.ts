// Pure derivations of the action board from inbox + leads. No I/O.

import type { MailEmail, MailLead } from "@/lib/atlas/mail";

export type ActionKind =
  | "handoff"
  | "negative_reply"
  | "neutral_reply"
  | "bounce"
  | "drafts_ready"
  | "prep_failed"
  | "stalled"
  | "no_contact";

export type ActionItem = {
  id: string;
  kind: ActionKind;
  priority: 1 | 2 | 3; // 1=stop-the-bleeding, 2=needs-you-today, 3=cleanup
  company: string;
  contactName: string | null;
  contactEmail: string | null;
  leadId: string;
  title: string;
  detail: string;
  ts: string | null;
  emailId?: string;
  secondary?: { kind: ActionKind; title: string }[]; // other things going on for the same lead
};

const STALL_THRESHOLD_MS = 7 * 24 * 60 * 60 * 1000; // 7 days — cold-outreach cadence

// Priority per kind. Lower number = more urgent.
const PRIORITY: Record<ActionKind, 1 | 2 | 3> = {
  bounce: 1,           // burns sender reputation every retry
  negative_reply: 1,   // CAN-SPAM / unsubscribe risk
  handoff: 1,          // money on the table — answer them
  prep_failed: 2,
  drafts_ready: 2,
  neutral_reply: 2,
  no_contact: 3,
  stalled: 3,
};

// Render order when the same lead emits multiple items.
const RANK: ActionKind[] = ["bounce", "negative_reply", "handoff", "prep_failed", "drafts_ready", "neutral_reply", "no_contact", "stalled"];
function rankOf(k: ActionKind) { return RANK.indexOf(k); }

function tsMs(a: ActionItem) {
  const v = a.ts ? new Date(a.ts).getTime() : NaN;
  return Number.isFinite(v) ? v : 0;
}

export function buildActionBoard(emails: MailEmail[], leads: MailLead[]): ActionItem[] {
  const items: ActionItem[] = [];
  const leadById = new Map(leads.map((l) => [l.leadId, l]));

  // ---- Pass 1: inbound emails ----
  // Dedupe per lead per kind: keep the newest. Older positives for the same lead
  // are squashed (folded into a single "N positive replies — needs handoff").
  const seenPositiveByLead = new Map<string, number>(); // leadId → count
  const seenNegativeByLead = new Set<string>();
  const seenNeutralByLead = new Set<string>();
  const sortedInbound = emails
    .filter((e) => e.direction === "inbound")
    .slice()
    .sort((a, b) => new Date(b.repliedAt ?? b.createdAt).getTime() - new Date(a.repliedAt ?? a.createdAt).getTime());

  for (const e of sortedInbound) {
    if (e.status === "handled") continue; // already dealt with
    const leadId = e.leadId ?? "";
    const lead = e.leadId ? leadById.get(e.leadId) : null;
    const baseCompany = e.company ?? lead?.company ?? "(unknown)";
    const baseContact = e.contactName ?? lead?.contactName ?? null;
    const baseEmail = e.contactEmail ?? lead?.contactEmail ?? null;

    if (e.sentiment === "positive") {
      const n = (seenPositiveByLead.get(leadId) ?? 0) + 1;
      seenPositiveByLead.set(leadId, n);
      if (n === 1) {
        items.push({
          id: `handoff-${e.id}`,
          kind: "handoff",
          priority: PRIORITY.handoff,
          company: baseCompany, contactName: baseContact, contactEmail: baseEmail, leadId,
          title: "Positive reply — needs handoff",
          detail: e.intentSummary ?? (e.body ?? "").slice(0, 220),
          ts: e.repliedAt ?? e.createdAt,
          emailId: e.id,
        });
      } else {
        // Annotate first handoff item with the count.
        const head = items.find((i) => i.leadId === leadId && i.kind === "handoff");
        if (head) head.detail = `${n} positive replies. ` + head.detail;
      }
    } else if (e.sentiment === "negative" && !seenNegativeByLead.has(leadId)) {
      // Only flag negatives while the sequence is still running — otherwise it's noise.
      const stillSending = lead?.outreachStatus === "sequence_active" || lead?.outreachStatus === "awaiting_reply";
      if (stillSending) {
        seenNegativeByLead.add(leadId);
        items.push({
          id: `neg-${e.id}`,
          kind: "negative_reply",
          priority: PRIORITY.negative_reply,
          company: baseCompany, contactName: baseContact, contactEmail: baseEmail, leadId,
          title: "Negative reply — stop the sequence",
          detail: e.intentSummary ?? (e.body ?? "").slice(0, 220),
          ts: e.repliedAt ?? e.createdAt,
          emailId: e.id,
        });
      }
    } else if ((e.sentiment === "neutral" || e.sentiment == null) && !seenNeutralByLead.has(leadId)) {
      // A "who is this?" reply still needs an answer.
      seenNeutralByLead.add(leadId);
      items.push({
        id: `neu-${e.id}`,
        kind: "neutral_reply",
        priority: PRIORITY.neutral_reply,
        company: baseCompany, contactName: baseContact, contactEmail: baseEmail, leadId,
        title: "Reply received — needs a human response",
        detail: e.intentSummary ?? (e.body ?? "").slice(0, 220),
        ts: e.repliedAt ?? e.createdAt,
        emailId: e.id,
      });
    }
  }

  // ---- Pass 2: bounces (per email, deduped by lead) ----
  const seenBounceByLead = new Set<string>();
  for (const e of emails) {
    if (e.status !== "bounced") continue;
    const leadId = e.leadId ?? "";
    if (seenBounceByLead.has(leadId)) continue;
    seenBounceByLead.add(leadId);
    items.push({
      id: `bounce-${e.id}`,
      kind: "bounce",
      priority: PRIORITY.bounce,
      company: e.company ?? "(unknown)",
      contactName: e.contactName, contactEmail: e.contactEmail, leadId,
      title: "Email bounced — stop using this address",
      detail: `To ${e.contactEmail ?? "?"}: "${e.subject ?? "(no subject)"}" bounced.`,
      ts: e.sentAt ?? e.createdAt,
      emailId: e.id,
    });
  }

  // ---- Pass 3: lead-status-driven items (handoff, drafts_ready, no_contact, prep_failed, stalled) ----
  const handoffLeadIds = new Set(items.filter((i) => i.kind === "handoff").map((i) => i.leadId));
  const now = Date.now();

  for (const l of leads) {
    const baseCompany = l.company;
    const baseContact = l.contactName;
    const baseEmail = l.contactEmail;

    // Lead-level handoff (Atlas marked it but no inbound row yet).
    if (l.outreachStatus === "needs_handoff" && !handoffLeadIds.has(l.leadId)) {
      handoffLeadIds.add(l.leadId);
      items.push({
        id: `handoff-lead-${l.leadId}`,
        kind: "handoff", priority: PRIORITY.handoff,
        company: baseCompany, contactName: baseContact, contactEmail: baseEmail, leadId: l.leadId,
        title: "Marked for handoff",
        detail: l.suggestedAsset?.title ? `Asset: ${l.suggestedAsset.title}` : "Atlas marked this lead needs_handoff.",
        ts: l.lastActivityAt,
      });
    }

    if (l.outreachStatus === "drafts_ready") {
      items.push({
        id: `drafts-${l.leadId}`,
        kind: "drafts_ready", priority: PRIORITY.drafts_ready,
        company: baseCompany, contactName: baseContact, contactEmail: baseEmail, leadId: l.leadId,
        title: "Drafts ready — review & approve",
        detail: l.suggestedAsset?.title ? `Asset: ${l.suggestedAsset.title}` : "Open in Outreach to review the sequence.",
        ts: l.lastActivityAt,
      });
    }

    if (l.outreachStatus === "prep_failed") {
      items.push({
        id: `prep-failed-${l.leadId}`,
        kind: "prep_failed", priority: PRIORITY.prep_failed,
        company: baseCompany, contactName: baseContact, contactEmail: baseEmail, leadId: l.leadId,
        title: "Outreach prep failed",
        detail: "Atlas couldn't generate drafts (no contact, mailbox issue, or agent error). Re-prepare or skip.",
        ts: l.lastActivityAt,
      });
    }

    if (l.outreachStatus === "no_contact") {
      items.push({
        id: `no-contact-${l.leadId}`,
        kind: "no_contact", priority: PRIORITY.no_contact,
        company: baseCompany, contactName: baseContact, contactEmail: null, leadId: l.leadId,
        title: "No contact email — enrich or skip",
        detail: "Atlas couldn't find a deliverable email. Run the enrichment waterfall or close as lost.",
        ts: l.lastActivityAt,
      });
    }

    if (l.outreachStatus === "sequence_active" || l.outreachStatus === "awaiting_reply") {
      // A sequence with no last_activity_at is the worst stall (likely broken).
      const ageMs = l.lastActivityAt ? now - new Date(l.lastActivityAt).getTime() : Infinity;
      if (ageMs > STALL_THRESHOLD_MS) {
        items.push({
          id: `stalled-${l.leadId}`,
          kind: "stalled", priority: PRIORITY.stalled,
          company: baseCompany, contactName: baseContact, contactEmail: baseEmail, leadId: l.leadId,
          title: l.lastActivityAt ? "Stalled — 7+ days no movement" : "Stalled — no activity timestamp",
          detail: "Send a manual touch, snooze, or stop the sequence.",
          ts: l.lastActivityAt,
        });
      }
    }
  }

  // ---- Dedupe by leadId: one row per lead, highest-priority item wins. Lower-ranked
  // items become `secondary` annotations on the primary row. ----
  const byLead = new Map<string, ActionItem[]>();
  for (const it of items) {
    const key = it.leadId || it.id;
    if (!byLead.has(key)) byLead.set(key, []);
    byLead.get(key)!.push(it);
  }
  const merged: ActionItem[] = [];
  for (const list of Array.from(byLead.values())) {
    list.sort((a: ActionItem, b: ActionItem) => rankOf(a.kind) - rankOf(b.kind));
    const head = list[0];
    if (list.length > 1) {
      head.secondary = list.slice(1).map((s: ActionItem) => ({ kind: s.kind, title: s.title }));
    }
    merged.push(head);
  }

  // Final sort: priority, then newest. Null timestamps treated as oldest WITHIN their priority.
  return merged.sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    return tsMs(b) - tsMs(a);
  });
}

export function groupByThread(emails: MailEmail[]) {
  const byThread = new Map<string, MailEmail[]>();
  for (const e of emails) {
    const key = e.threadId || `solo-${e.id}`;
    if (!byThread.has(key)) byThread.set(key, []);
    byThread.get(key)!.push(e);
  }
  return Array.from(byThread.entries())
    .map(([threadId, list]) => {
      const sorted = list.slice().sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
      );
      const newest = sorted[sorted.length - 1];
      return { threadId, messages: sorted, newestAt: newest.createdAt, latest: newest };
    })
    .sort((a, b) => new Date(b.newestAt).getTime() - new Date(a.newestAt).getTime());
}
