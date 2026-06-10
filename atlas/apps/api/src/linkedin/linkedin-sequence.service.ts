import { Inject, Injectable, Logger } from "@nestjs/common";
import { InjectQueue } from "@nestjs/bullmq";
import type { Queue } from "bullmq";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { schema } from "@atlas/db";
import { LinkedinCliService } from "./linkedin-cli.service";
import { LinkedinPolicyService, type LiAction } from "./linkedin-policy.service";

/** Connection-accept poll cadence + give-up horizon. */
const STATUS_CHECK_MS = 12 * 3_600_000; // re-check acceptance every 12h
const INVITE_EXPIRY_MS = 14 * 86_400_000; // give up if not accepted in 14 days
/** Days between DMs (index = DMs already sent; step 0 = opener, sent on acceptance). */
const DM_GAP_DAYS = [0, 3, 5, 7, 7];

/**
 * L3 — the LinkedIn outreach executor. Drives a lead through connect → (poll) status →
 * message → follow-ups via the sidecar. EVERY LinkedIn action passes the L2 guardrail
 * (checkAndReserve before, recordError on a blocking failure) and a blocked reservation
 * reschedules instead of forcing the action. Message bodies are Claude-drafted, stored as
 * approved outreach_drafts with channel='linkedin'. The connection request carries no note
 * (the CLI's connect verb sends none) — the opener is the first DM after acceptance.
 */
@Injectable()
export class LinkedinSequenceService {
  private readonly logger = new Logger(LinkedinSequenceService.name);
  private selfName: string | null = null;

  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    @InjectQueue("linkedin_sequence") private readonly queue: Queue,
    private readonly cli: LinkedinCliService,
    private readonly policy: LinkedinPolicyService,
  ) {}

  /** Begin LinkedIn outreach for a lead: send the connection request, then poll for acceptance. */
  async start(orgId: string, leadId: string): Promise<{ started: boolean; reason?: string }> {
    const handle = await this.handleFor(orgId, leadId);
    if (!handle) return { started: false, reason: "no_linkedin_handle" };

    const drafts = await this.drafts(orgId, leadId);
    if (drafts.length === 0) return { started: false, reason: "no_approved_drafts" };

    const acct = await this.policy.pickAccount(orgId);
    if (!acct) return { started: false, reason: "no_active_account" };

    // Idempotency: CLAIM the per-lead slot BEFORE cli.connect, so a double-approve (UI double-click,
    // retry, two operators) can't fire two connection requests at the same person. The unique index is
    // on leadId; onConflictDoNothing returns [] when a row already exists.
    const claimed = await this.db
      .insert(schema.linkedinSequenceState)
      .values({
        organizationId: orgId, leadId, status: "invite_sent",
        linkedinAccountId: acct.id, providerProfileId: handle,
        profileUrl: await this.profileUrlFor(orgId, leadId),
        currentStep: 0, totalSteps: drafts.length, invitedAt: new Date(),
      })
      .onConflictDoNothing({ target: schema.linkedinSequenceState.leadId })
      .returning({ id: schema.linkedinSequenceState.id });

    if (claimed.length === 0) {
      // A row already exists — re-claim ONLY if it's terminal (a prior run that ended). A live
      // sequence means this is a duplicate approve: refuse, don't fire a second invite.
      const [ex] = await this.db
        .select({ status: schema.linkedinSequenceState.status })
        .from(schema.linkedinSequenceState)
        .where(and(eq(schema.linkedinSequenceState.organizationId, orgId), eq(schema.linkedinSequenceState.leadId, leadId)))
        .limit(1);
      if (ex && !["stopped", "failed", "completed"].includes(ex.status)) {
        return { started: false, reason: "already_active" };
      }
      await this.db.update(schema.linkedinSequenceState)
        .set({ status: "invite_sent", linkedinAccountId: acct.id, providerProfileId: handle, currentStep: 0, totalSteps: drafts.length, invitedAt: new Date(), acceptedAt: null, lastSentAt: null, lastError: null, updatedAt: new Date() })
        .where(eq(schema.linkedinSequenceState.leadId, leadId));
    }

    // Slot held in invite_sent; reserve + send the connect. Release to 'failed' on any failure so the
    // lead isn't stuck looking invited when no invite went out.
    const res = await this.policy.checkAndReserve(orgId, acct.id, "connect");
    if (!res.ok) {
      await this.fail(leadId, `blocked:${res.reason}`);
      return { started: false, reason: res.reason };
    }
    const connect = await this.cli.connect(handle);
    if (!connect.ok) {
      await this.policy.recordError(orgId, acct.id, connect.errorType);
      await this.fail(leadId, `connect:${connect.errorType}`);
      return { started: false, reason: connect.errorType };
    }

    await this.db.update(schema.leads).set({ linkedinStatus: "li_invite_sent" }).where(eq(schema.leads.id, leadId));
    await this.reschedule(orgId, leadId, STATUS_CHECK_MS); // reschedule writes nextSendAt (schedule doesn't)
    this.logger.log(`LinkedIn invite sent to ${handle} for lead ${leadId} (from acct ${acct.id})`);
    return { started: true };
  }

  /** One step of the sequence — called by the processor. */
  async advance(orgId: string, leadId: string): Promise<void> {
    const [state] = await this.db
      .select()
      .from(schema.linkedinSequenceState)
      .where(and(eq(schema.linkedinSequenceState.organizationId, orgId), eq(schema.linkedinSequenceState.leadId, leadId)))
      .limit(1);
    if (!state) return;
    if (["stopped", "completed", "failed"].includes(state.status)) return;

    const handle = state.providerProfileId ?? (await this.handleFor(orgId, leadId));
    if (!handle) { await this.fail(leadId, "no_handle"); return; }

    // ---- paused: a checkpoint/auth breaker pause parked this sequence. Probe for a live account and
    // either resume where we left off or keep the chain alive (without it, the paused job dead-ends). ----
    if (state.status === "paused") {
      const live = await this.policy.pickAccount(orgId);
      if (!live) { await this.reschedule(orgId, leadId, 6 * 3_600_000); return; } // still down → re-probe in 6h
      const resume = !state.acceptedAt ? "invite_sent" : (state.currentStep >= 1 ? "messaging" : "connected");
      await this.setStatus(leadId, resume, { linkedinAccountId: live.id, lastError: null });
      await this.schedule(orgId, leadId, 0);
      this.logger.log(`LinkedIn sequence resumed (${resume}) for lead ${leadId} on acct ${live.id}`);
      return;
    }

    const acctId = state.linkedinAccountId ?? (await this.policy.pickAccount(orgId))?.id ?? null;
    if (!acctId) { await this.reschedule(orgId, leadId, 3_600_000); return; } // no active account → wait an hour

    // ---- waiting on acceptance ----
    if (state.status === "invite_sent") {
      if (state.invitedAt && Date.now() - new Date(state.invitedAt as any).getTime() > INVITE_EXPIRY_MS) {
        await this.fail(leadId, "invite_not_accepted"); return;
      }
      const st = await this.reserved(orgId, acctId, "view", () => this.cli.status(handle));
      if (!st.ok) { await this.onBlock(orgId, leadId, st); return; }
      if (st.data.state === "Connected") {
        // CAS the transition so two redelivered status jobs can't both enqueue an opener (H7).
        const accepted = await this.db.update(schema.linkedinSequenceState)
          .set({ status: "connected", acceptedAt: new Date(), linkedinAccountId: acctId, updatedAt: new Date() })
          .where(and(eq(schema.linkedinSequenceState.id, state.id), eq(schema.linkedinSequenceState.status, "invite_sent")))
          .returning({ id: schema.linkedinSequenceState.id });
        if (accepted.length > 0) await this.schedule(orgId, leadId, 0); // proceed to send the opener now
      } else if (st.data.state === "Qualified" && state.invitedAt && Date.now() - new Date(state.invitedAt as any).getTime() > 3_600_000) {
        // 'Qualified' = connectable again → the invite was declined / withdrawn / expired. (1h grace so we
        // don't misread the brief window before LinkedIn registers a freshly-sent invite as 'Pending'.)
        await this.fail(leadId, "invite_declined_or_withdrawn"); return;
      } else {
        await this.reschedule(orgId, leadId, STATUS_CHECK_MS); // Pending (or Qualified within grace) → check later
      }
      return;
    }

    // ---- connected / messaging: send the next DM ----
    if (state.status === "connected" || state.status === "messaging") {
      // Stop-on-reply: read the thread before sending. Runs at step 0 too, so a prospect who messages
      // first (between accept and our opener) isn't blasted over their live reply (M4). Empty thread → false.
      const th = await this.reserved(orgId, acctId, "view", () => this.cli.thread(handle));
      if (th.ok && (await this.hasInboundReply(th.data))) {
        await this.setStatus(leadId, "completed", {});
        await this.handoff(orgId, leadId);
        return;
      }

      const drafts = await this.drafts(orgId, leadId);
      const next = drafts[state.currentStep]; // currentStep = DMs already sent
      if (!next) { await this.setStatus(leadId, "completed", {}); return; }
      const sentStep = state.currentStep + 1;

      // CLAIM the step ATOMICALLY before sending — CAS on (id, currentStep, status). A duplicate/redelivered
      // job reading the same currentStep loses the race (claim.length===0) and sends nothing (C1). Released
      // back to the original step on send failure so the retry re-attempts THIS exact step.
      const claim = await this.db.update(schema.linkedinSequenceState)
        .set({ status: "messaging", currentStep: sentStep, lastSentAt: new Date(), updatedAt: new Date() })
        .where(and(
          eq(schema.linkedinSequenceState.id, state.id),
          eq(schema.linkedinSequenceState.currentStep, state.currentStep),
          inArray(schema.linkedinSequenceState.status, ["connected", "messaging"]),
        ))
        .returning({ id: schema.linkedinSequenceState.id });
      if (claim.length === 0) return; // another job already claimed/sent this step

      const release = () => this.db.update(schema.linkedinSequenceState)
        .set({ status: state.status, currentStep: state.currentStep, lastSentAt: (state.lastSentAt as Date | null) ?? null, updatedAt: new Date() })
        .where(eq(schema.linkedinSequenceState.id, state.id));

      const msg = await this.reserved(orgId, acctId, "message", () => this.cli.message(handle, next.body ?? ""));
      if (!msg.ok) { await release(); await this.onBlock(orgId, leadId, msg); return; }
      if (!msg.data.sent) { await release(); await this.reschedule(orgId, leadId, STATUS_CHECK_MS); return; }

      // Sent — finalize. currentStep is already advanced by the claim; only flip to completed if it was the last.
      await this.db.update(schema.outreachDrafts).set({ status: "sent", sentAt: new Date() }).where(eq(schema.outreachDrafts.id, next.id));
      if (sentStep >= drafts.length) {
        await this.db.update(schema.linkedinSequenceState).set({ status: "completed", updatedAt: new Date() }).where(eq(schema.linkedinSequenceState.id, state.id));
      }
      await this.db.insert(schema.activities).values({
        organizationId: orgId, leadId, actorType: "agent", verb: sentStep === 1 ? "li_message_sent" : "li_follow_up_sent",
        meta: { step: sentStep, handle },
      });
      await this.db.update(schema.leads).set({ linkedinStatus: "li_messaging", lastActivityAt: new Date() }).where(eq(schema.leads.id, leadId));

      if (sentStep < drafts.length) {
        const delay = (DM_GAP_DAYS[sentStep] ?? 7) * 86_400_000;
        await this.reschedule(orgId, leadId, delay);
      }
      this.logger.log(`LinkedIn DM ${sentStep}/${drafts.length} sent to ${handle} (lead ${leadId})`);
      return;
    }
  }

  /** Set the lead's LinkedIn message drafts (Claude-written opener + follow-ups), approved + ready. */
  async setDrafts(orgId: string, leadId: string, messages: Array<{ step?: number; body: string }>): Promise<{ count: number; reason?: string }> {
    const [lead] = await this.db
      .select({ tier: schema.leads.tier })
      .from(schema.leads)
      .where(and(eq(schema.leads.organizationId, orgId), eq(schema.leads.id, leadId)))
      .limit(1);
    if (!lead) return { count: 0 };

    // Refuse to rewrite drafts mid-flight: once a DM has gone out (currentStep > 0), a delete+reinsert
    // races a running advance() and re-indexes the send pointer → wrong body / re-send (M1).
    const [seq] = await this.db
      .select({ status: schema.linkedinSequenceState.status, currentStep: schema.linkedinSequenceState.currentStep })
      .from(schema.linkedinSequenceState)
      .where(and(eq(schema.linkedinSequenceState.organizationId, orgId), eq(schema.linkedinSequenceState.leadId, leadId)))
      .limit(1);
    if (seq && seq.currentStep > 0 && !["stopped", "completed", "failed"].includes(seq.status)) {
      return { count: 0, reason: "sequence_in_flight" };
    }

    const clean = messages.filter((m) => m?.body?.trim());
    // Rewrite atomically so a concurrent drafts() read can't observe an empty/partial set.
    await this.db.transaction(async (tx) => {
      await tx.delete(schema.outreachDrafts).where(and(
        eq(schema.outreachDrafts.organizationId, orgId),
        eq(schema.outreachDrafts.leadId, leadId),
        eq(schema.outreachDrafts.channel, "linkedin" as any),
      ));
      for (let i = 0; i < clean.length; i++) {
        await tx.insert(schema.outreachDrafts).values({
          organizationId: orgId, leadId, tier: lead.tier, channel: "linkedin" as any,
          step: clean[i]!.step ?? i + 1, body: clean[i]!.body, status: "approved", variant: "li_dm",
        });
      }
    });
    return { count: clean.length };
  }

  /** LinkedIn sequence pipeline for the org (drives the L4 Dashboard). */
  async pipeline(orgId: string) {
    const rows = await this.db
      .select({
        leadId: schema.linkedinSequenceState.leadId,
        status: schema.linkedinSequenceState.status,
        currentStep: schema.linkedinSequenceState.currentStep,
        totalSteps: schema.linkedinSequenceState.totalSteps,
        handle: schema.linkedinSequenceState.providerProfileId,
        profileUrl: schema.linkedinSequenceState.profileUrl,
        invitedAt: schema.linkedinSequenceState.invitedAt,
        lastSentAt: schema.linkedinSequenceState.lastSentAt,
        nextSendAt: schema.linkedinSequenceState.nextSendAt,
        lastError: schema.linkedinSequenceState.lastError,
        company: schema.companies.name,
      })
      .from(schema.linkedinSequenceState)
      .leftJoin(schema.leads, eq(schema.linkedinSequenceState.leadId, schema.leads.id))
      .leftJoin(schema.companies, eq(schema.leads.companyId, schema.companies.id))
      .where(eq(schema.linkedinSequenceState.organizationId, orgId))
      .orderBy(asc(schema.linkedinSequenceState.updatedAt));
    return rows;
  }

  async stop(orgId: string, leadId: string, reason: string): Promise<{ stopped: boolean }> {
    await this.db.update(schema.linkedinSequenceState)
      .set({ status: "stopped", lastError: reason, updatedAt: new Date() })
      .where(and(eq(schema.linkedinSequenceState.organizationId, orgId), eq(schema.linkedinSequenceState.leadId, leadId)));
    await this.db.update(schema.leads).set({ linkedinStatus: "li_stopped" }).where(eq(schema.leads.id, leadId));
    return { stopped: true };
  }

  /**
   * Leads that have a LinkedIn handle and are NOT in an active sequence — the candidates the Outreach
   * panel can draft + approve. (Leads in an active sequence live in pipeline(); a terminal sequence is
   * re-startable so it stays eligible.) Includes a count of drafts already set for each.
   */
  async eligibleLeads(orgId: string) {
    const handle = sql<string | null>`${schema.leads.suggestedAsset} -> 'linkedin' ->> 'handle'`;
    const rows = await this.db
      .select({
        leadId: schema.leads.id,
        tier: schema.leads.tier,
        company: schema.companies.name,
        person: sql<string | null>`${schema.leads.suggestedAsset} -> 'linkedin' ->> 'personName'`,
        handle,
        profileUrl: sql<string | null>`${schema.leads.suggestedAsset} -> 'linkedin' ->> 'url'`,
        seqStatus: schema.linkedinSequenceState.status,
        draftCount: sql<number>`(select count(*)::int from ${schema.outreachDrafts} d where d.lead_id = ${schema.leads.id} and d.channel = 'linkedin')`,
      })
      .from(schema.leads)
      .leftJoin(schema.companies, eq(schema.leads.companyId, schema.companies.id))
      .leftJoin(schema.linkedinSequenceState, eq(schema.linkedinSequenceState.leadId, schema.leads.id))
      .where(and(eq(schema.leads.organizationId, orgId), sql`${handle} is not null`))
      .orderBy(asc(schema.leads.tier))
      .limit(200);
    // Eligible = not yet sequenced, or a terminal sequence (start() can re-claim those).
    return rows.filter((r) => !r.seqStatus || ["stopped", "failed", "completed"].includes(r.seqStatus));
  }

  /** The lead's current LinkedIn drafts (so the Outreach panel can load + edit agent-written ones). */
  async getDrafts(orgId: string, leadId: string): Promise<Array<{ step: number; body: string }>> {
    const rows = await this.drafts(orgId, leadId);
    return rows.map((r) => ({ step: r.step ?? 0, body: r.body ?? "" }));
  }

  // ---- guardrail-wrapped verb ----
  private async reserved<T>(orgId: string, accountId: string, action: LiAction, fn: () => Promise<{ ok: true; data: T } | { ok: false; errorType: string; message: string }>): Promise<Reserved<T>> {
    const res = await this.policy.checkAndReserve(orgId, accountId, action);
    if (!res.ok) return { ok: false, blocked: res.reason, nextAtMs: res.nextAtMs };
    const r = await fn();
    if (!r.ok) {
      await this.policy.recordError(orgId, accountId, r.errorType); // breaker
      return { ok: false, errorType: r.errorType };
    }
    return { ok: true, data: r.data };
  }

  private async onBlock(orgId: string, leadId: string, r: { blocked?: string; nextAtMs?: number; errorType?: string }): Promise<void> {
    // Cap/window block → reschedule to the open time; breaker error → back off an hour.
    if (r.blocked === "outside_window" && r.nextAtMs) { await this.reschedule(orgId, leadId, Math.max(60_000, r.nextAtMs - Date.now())); return; }
    if (r.errorType === "checkpoint_challenge" || r.errorType === "authentication") {
      await this.db.update(schema.linkedinSequenceState).set({ status: "paused", lastError: r.errorType, updatedAt: new Date() })
        .where(and(eq(schema.linkedinSequenceState.organizationId, orgId), eq(schema.linkedinSequenceState.leadId, leadId)));
      await this.reschedule(orgId, leadId, 6 * 3_600_000); // account paused by the breaker; revisit later
      return;
    }
    await this.reschedule(orgId, leadId, 3_600_000);
  }

  // ---- helpers ----
  private async reschedule(orgId: string, leadId: string, delayMs: number): Promise<void> {
    await this.db.update(schema.linkedinSequenceState)
      .set({ nextSendAt: new Date(Date.now() + delayMs), updatedAt: new Date() })
      .where(and(eq(schema.linkedinSequenceState.organizationId, orgId), eq(schema.linkedinSequenceState.leadId, leadId)));
    await this.schedule(orgId, leadId, delayMs);
  }
  private async schedule(orgId: string, leadId: string, delayMs: number): Promise<void> {
    await this.queue.add("li_step", { kind: "li_step", organizationId: orgId, leadId }, { delay: Math.max(0, delayMs) });
  }
  private async setStatus(leadId: string, status: string, extra: Record<string, unknown>): Promise<void> {
    await this.db.update(schema.linkedinSequenceState).set({ status, ...extra, updatedAt: new Date() }).where(eq(schema.linkedinSequenceState.leadId, leadId));
  }
  private async fail(leadId: string, reason: string): Promise<void> {
    await this.db.update(schema.linkedinSequenceState).set({ status: "failed", lastError: reason, updatedAt: new Date() }).where(eq(schema.linkedinSequenceState.leadId, leadId));
    await this.db.update(schema.leads).set({ linkedinStatus: "li_stopped" }).where(eq(schema.leads.id, leadId));
  }
  private async handoff(orgId: string, leadId: string): Promise<void> {
    await this.db.update(schema.leads).set({ outreachStatus: "needs_handoff", lastActivityAt: new Date() }).where(eq(schema.leads.id, leadId));
    await this.db.insert(schema.activities).values({ organizationId: orgId, leadId, actorType: "system", verb: "li_replied", meta: { reason: "linkedin reply" } });
  }

  /** Approved LinkedIn message drafts for the lead, in send order. */
  private async drafts(orgId: string, leadId: string) {
    return this.db
      .select({ id: schema.outreachDrafts.id, step: schema.outreachDrafts.step, body: schema.outreachDrafts.body })
      .from(schema.outreachDrafts)
      .where(and(
        eq(schema.outreachDrafts.organizationId, orgId),
        eq(schema.outreachDrafts.leadId, leadId),
        eq(schema.outreachDrafts.channel, "linkedin" as any),
      ))
      .orderBy(asc(schema.outreachDrafts.step));
  }

  private async leadAsset(orgId: string, leadId: string): Promise<any> {
    const [lead] = await this.db
      .select({ suggestedAsset: schema.leads.suggestedAsset })
      .from(schema.leads)
      .where(and(eq(schema.leads.organizationId, orgId), eq(schema.leads.id, leadId)))
      .limit(1);
    return (lead?.suggestedAsset as any)?.linkedin ?? null;
  }
  private async handleFor(orgId: string, leadId: string): Promise<string | null> {
    return (await this.leadAsset(orgId, leadId))?.handle ?? null;
  }
  private async profileUrlFor(orgId: string, leadId: string): Promise<string | null> {
    return (await this.leadAsset(orgId, leadId))?.url ?? null;
  }

  private async selfFullName(): Promise<string | null> {
    if (this.selfName) return this.selfName;
    const who = await this.cli.whoami();
    if (who.ok) this.selfName = who.data.self?.full_name ?? null;
    return this.selfName;
  }
  private async hasInboundReply(thread: { messages?: Array<{ sender?: string; text?: string }> | null }): Promise<boolean> {
    const msgs = thread.messages ?? [];
    if (msgs.length === 0) return false;
    const self = await this.selfFullName();
    // FAIL CLOSED: if we can't resolve our own identity (whoami hiccup), do NOT classify anything as a
    // reply — otherwise our own opener reads as inbound and we hand off after our first message (H1).
    if (!self || !normName(self)) return false;
    // A message is inbound iff it has a sender that is positively NOT us (M3 — require a self-match,
    // tolerant of truncation/credentials, rather than treating any non-exact-match as a stranger).
    return msgs.some((m) => {
      const sender = (m.sender ?? "").trim();
      return sender.length > 0 && !isSelfSender(sender, self);
    });
  }
}

/** Normalize a display name: strip diacritics, credential tails (", MBA"), emoji/punctuation, casing. */
function normName(s: string | null | undefined): string {
  return (s ?? "")
    .normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/,.*$/, "")
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Is this thread sender us? Positive match, tolerant of truncation ("Adarsh K." for "Adarsh Kumar"). */
function isSelfSender(sender: string, self: string): boolean {
  const a = normName(sender), b = normName(self);
  if (!a || !b) return false;
  return a === b || a.startsWith(b) || b.startsWith(a);
}

type Reserved<T> =
  | { ok: true; data: T }
  | { ok: false; blocked?: string; nextAtMs?: number; errorType?: string };
