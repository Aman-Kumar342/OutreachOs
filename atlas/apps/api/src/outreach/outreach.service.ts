import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { and, eq, desc, asc, inArray, isNull, isNotNull, ilike, or } from "drizzle-orm";
import { InjectQueue } from "@nestjs/bullmq";
import type { Queue } from "bullmq";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { schema } from "@atlas/db";
import { SequenceService, STEP_GAP_DAYS } from "./sequence.service";
import { ReplyPollService } from "./reply-poll.service";

@Injectable()
export class OutreachService {
  constructor(
    @Inject(DRIZZLE) private readonly db: Db,
    // send_email runs on "maintenance" (outreach queue is the agent's).
    @InjectQueue("maintenance") private readonly sendQueue: Queue,
    @InjectQueue("outreach") private readonly outreachQueue: Queue,
    private readonly sequence: SequenceService,
    private readonly replyPoll: ReplyPollService,
  ) {}

  /** Leads that replied positively and need a human (O5 handoff queue), newest first. */
  async handoffQueue(orgId: string) {
    const leads = await this.db
      .select({
        leadId: schema.leads.id,
        tier: schema.leads.tier,
        companyName: schema.companies.name,
        suggestedAsset: schema.leads.suggestedAsset,
        contactEmail: schema.contacts.email,
      })
      .from(schema.leads)
      .innerJoin(schema.companies, eq(schema.leads.companyId, schema.companies.id))
      .leftJoin(schema.contacts, eq(schema.leads.primaryContactId, schema.contacts.id))
      .where(and(eq(schema.leads.organizationId, orgId), eq(schema.leads.outreachStatus, "needs_handoff")))
      .orderBy(desc(schema.leads.lastActivityAt))
      .limit(100);

    const ids = leads.map((l) => l.leadId);
    const replies = ids.length
      ? await this.db
          .select({ leadId: schema.emails.leadId, subject: schema.emails.subject, body: schema.emails.body, sentiment: schema.emails.sentiment, summary: schema.emails.intentSummary, createdAt: schema.emails.createdAt })
          .from(schema.emails)
          .where(and(eq(schema.emails.organizationId, orgId), eq(schema.emails.direction, "inbound"), inArray(schema.emails.leadId, ids as string[])))
          .orderBy(desc(schema.emails.createdAt))
      : [];
    const latestReply = new Map<string, any>();
    for (const r of replies) if (r.leadId && !latestReply.has(r.leadId)) latestReply.set(r.leadId, r);
    return leads.map((l) => ({ ...l, reply: latestReply.get(l.leadId) ?? null }));
  }

  /** Mark a handed-off lead as handled (clears it from the handoff queue, closes its task). */
  async markHandled(orgId: string, leadId: string) {
    await this.db.update(schema.leads).set({ outreachStatus: "handed_off" }).where(and(eq(schema.leads.organizationId, orgId), eq(schema.leads.id, leadId)));
    await this.db.update(schema.tasks).set({ status: "done" }).where(and(eq(schema.tasks.organizationId, orgId), eq(schema.tasks.leadId, leadId), eq(schema.tasks.status, "open")));
    return { handled: true };
  }

  /** Manually trigger a reply poll for this org (otherwise runs every 10 min). */
  async pollReplies(orgId: string) {
    return this.replyPoll.pollOrg(orgId);
  }

  /** The outreach pipeline: every lead that has an outreach_status, with drafts + asset + recipient. */
  async pipeline(orgId: string, limit = 300) {
    const leads = await this.db
      .select({
        leadId: schema.leads.id,
        tier: schema.leads.tier,
        outreachStatus: schema.leads.outreachStatus,
        suggestedAsset: schema.leads.suggestedAsset,
        companyName: schema.companies.name,
        domain: schema.companies.domain,
        contactEmail: schema.contacts.email,
        emailStatus: schema.contacts.emailStatus,
        contactName: schema.contacts.fullName,
        linkedinStatus: schema.leads.linkedinStatus,
        contactSocials: schema.contacts.socials,
        companySocials: schema.companies.socials,
      })
      .from(schema.leads)
      .innerJoin(schema.companies, eq(schema.leads.companyId, schema.companies.id))
      .leftJoin(schema.contacts, eq(schema.leads.primaryContactId, schema.contacts.id))
      .where(and(eq(schema.leads.organizationId, orgId), isNotNull(schema.leads.outreachStatus)))
      .orderBy(desc(schema.leads.updatedAt))
      .limit(limit);

    const ids = leads.map((l) => l.leadId);
    const drafts = ids.length
      ? await this.db
          .select({
            id: schema.outreachDrafts.id,
            leadId: schema.outreachDrafts.leadId,
            channel: schema.outreachDrafts.channel,
            step: schema.outreachDrafts.step,
            variant: schema.outreachDrafts.variant,
            subject: schema.outreachDrafts.subject,
            body: schema.outreachDrafts.body,
            evidence: schema.outreachDrafts.evidence,
            status: schema.outreachDrafts.status,
            sentAt: schema.outreachDrafts.sentAt,
            sendAt: schema.outreachDrafts.sendAt,
            sendOffsetDays: schema.outreachDrafts.sendOffsetDays,
          })
          .from(schema.outreachDrafts)
          .where(and(eq(schema.outreachDrafts.organizationId, orgId), inArray(schema.outreachDrafts.leadId, ids)))
          .orderBy(asc(schema.outreachDrafts.step))
      : [];

    const byLead = new Map<string, any[]>();
    for (const d of drafts) {
      if (!byLead.has(d.leadId)) byLead.set(d.leadId, []);
      byLead.get(d.leadId)!.push(d);
    }
    // Annotate WHEN each draft happens (day offset from approval). Email steps are driven by
    // the sequence engine's cadence (authoritative); LinkedIn/social steps use the day the
    // agent planned (manual reminders), falling back to interleaving just after each email.
    for (const list of byLead.values()) {
      const emails = list.filter((d) => d.channel === "email").sort((a, b) => a.step - b.step);
      let cum = 0;
      const emailDays: number[] = [];
      emails.forEach((d, i) => {
        cum += STEP_GAP_DAYS[i] ?? STEP_GAP_DAYS[STEP_GAP_DAYS.length - 1];
        d.sendOffsetDays = cum;
        emailDays.push(cum);
      });
      for (const d of list) {
        if (d.channel === "email") continue;
        // Keep the agent's planned day; otherwise drop the social touch in 1 day after step N.
        if (d.sendOffsetDays == null) d.sendOffsetDays = (emailDays[d.step - 1] ?? 0) + 1;
      }
    }
    return leads.map((l) => ({
      ...l,
      linkedinUrl: this.pickLinkedin(l.contactSocials) ?? this.pickLinkedin(l.companySocials),
      drafts: byLead.get(l.leadId) ?? [],
    }));
  }

  /** Pull a LinkedIn profile/company URL out of a socials JSON blob. */
  private pickLinkedin(socials: unknown): string | null {
    const li = (socials as Record<string, unknown> | null)?.linkedin;
    return typeof li === "string" && li.trim() ? li.trim() : null;
  }

  /**
   * Record a manually-sent LinkedIn touch. LinkedIn is a manual channel: the user opens the
   * lead's profile/DM, sends the message themselves, then marks it sent here so the draft,
   * timeline, and lead status reflect it (and it shows in the Sent tab + activity log).
   */
  async markLinkedinSent(orgId: string, leadId: string, draftId: string) {
    const [draft] = await this.db
      .select({ id: schema.outreachDrafts.id, body: schema.outreachDrafts.body, step: schema.outreachDrafts.step, channel: schema.outreachDrafts.channel, status: schema.outreachDrafts.status })
      .from(schema.outreachDrafts)
      .where(and(eq(schema.outreachDrafts.id, draftId), eq(schema.outreachDrafts.organizationId, orgId), eq(schema.outreachDrafts.leadId, leadId)))
      .limit(1);
    if (!draft) throw new NotFoundException("LinkedIn draft not found");
    if (draft.channel === "email") throw new BadRequestException("That's an email draft — use Approve & send.");
    if (draft.status === "sent") return { marked: true };

    await this.db.update(schema.outreachDrafts).set({ status: "sent", sentAt: new Date() }).where(eq(schema.outreachDrafts.id, draftId));
    await this.db.insert(schema.emails).values({
      organizationId: orgId, leadId, channel: "linkedin", direction: "outbound",
      body: draft.body, sentAt: new Date(), status: "sent",
    });
    await this.db.update(schema.leads).set({
      linkedinStatus: "li_messaged",
      pipelineStage: "contacted" as any,
      lastActivityAt: new Date(),
    }).where(and(eq(schema.leads.id, leadId), eq(schema.leads.organizationId, orgId)));
    await this.db.insert(schema.activities).values({
      organizationId: orgId, leadId, actorType: "user", verb: "linkedin_message_sent",
      meta: { manual: true, step: draft.step },
    });
    return { marked: true };
  }

  /** Edit a draft's subject/body before it's sent. */
  async editDraft(orgId: string, draftId: string, fields: { subject?: string; body?: string }) {
    const [draft] = await this.db
      .select({ status: schema.outreachDrafts.status })
      .from(schema.outreachDrafts)
      .where(and(eq(schema.outreachDrafts.id, draftId), eq(schema.outreachDrafts.organizationId, orgId)))
      .limit(1);
    if (!draft) throw new NotFoundException("Draft not found");
    if (draft.status === "sent") throw new BadRequestException("This draft was already sent and can't be edited.");
    await this.db
      .update(schema.outreachDrafts)
      .set({
        ...(fields.subject !== undefined ? { subject: fields.subject } : {}),
        ...(fields.body !== undefined ? { body: fields.body } : {}),
      })
      .where(eq(schema.outreachDrafts.id, draftId));
    return { updated: true };
  }

  /** Search analyzed leads by company name/domain/city, for ad-hoc outreach prep from the Outreach page. */
  async searchLeads(orgId: string, q: string, limit = 30) {
    const trimmed = q.trim();
    if (!trimmed) return [];
    const term = `%${trimmed}%`;
    // Also match the first significant token so a full label like "SimonMed Imaging - Jacksonville"
    // still finds a company stored as just "SimonMed Imaging".
    const firstToken = trimmed.split(/[\s,-]+/).filter((t) => t.length >= 3)[0];
    const tokenTerm = firstToken ? `%${firstToken}%` : term;
    return this.db
      .select({
        leadId: schema.leads.id,
        tier: schema.leads.tier,
        outreachStatus: schema.leads.outreachStatus,
        analysisStatus: schema.leads.analysisStatus,
        companyName: schema.companies.name,
        domain: schema.companies.domain,
        contactEmail: schema.contacts.email,
      })
      .from(schema.leads)
      .innerJoin(schema.companies, eq(schema.leads.companyId, schema.companies.id))
      .leftJoin(schema.contacts, eq(schema.leads.primaryContactId, schema.contacts.id))
      .where(and(
        eq(schema.leads.organizationId, orgId),
        eq(schema.leads.status, "active" as any),
        or(
          ilike(schema.companies.name, term),
          ilike(schema.companies.domain, term),
          ilike(schema.companies.city, term),
          ilike(schema.companies.name, tokenTerm),
        ),
      ))
      .orderBy(desc(schema.leads.overallScore))
      .limit(limit);
  }

  /** Enqueue outreach prep for a batch of leads (enrich + asset + drafts). */
  async prepareLeads(orgId: string, leadIds: string[]) {
    if (leadIds.length === 0) return { queued: 0 };
    await this.db
      .update(schema.leads)
      .set({ outreachStatus: "preparing" })
      .where(and(eq(schema.leads.organizationId, orgId), inArray(schema.leads.id, leadIds)));
    for (const leadId of leadIds) {
      await this.outreachQueue.add("outreach", { kind: "outreach", organizationId: orgId, leadId });
    }
    return { queued: leadIds.length };
  }

  /** Prepare outreach for all analyzed leads from one search query (null = ungrouped). */
  async prepareByQuery(orgId: string, query: string | null, limit = 200) {
    const rows = await this.db
      .select({ id: schema.leads.id })
      .from(schema.leads)
      .where(and(
        eq(schema.leads.organizationId, orgId),
        eq(schema.leads.status, "active" as any),
        eq(schema.leads.analysisStatus, "done"),
        query === null ? isNull(schema.leads.discoveryQuery) : eq(schema.leads.discoveryQuery, query),
      ))
      .limit(limit);
    return this.prepareLeads(orgId, rows.map((r) => r.id));
  }

  /** Approve a lead's drafts and START the automated email sequence (send step 1 + schedule follow-ups). */
  async approveAndSend(orgId: string, leadId: string) {
    // Can't send without an active mailbox — fail loudly instead of pausing silently.
    if (!(await this.sequence.canSend(orgId))) {
      throw new BadRequestException("No active sending mailbox. Add one in Settings → Sending Accounts (or connect Gmail) before sending.");
    }
    // Must have a recipient email.
    const [lead] = await this.db
      .select({ contactId: schema.leads.primaryContactId })
      .from(schema.leads)
      .where(and(eq(schema.leads.id, leadId), eq(schema.leads.organizationId, orgId)))
      .limit(1);
    const email = lead?.contactId
      ? (await this.db.select({ email: schema.contacts.email }).from(schema.contacts).where(eq(schema.contacts.id, lead.contactId)).limit(1))[0]?.email
      : null;
    if (!email) {
      throw new BadRequestException("No contact email for this lead. Use “Find contact details” first.");
    }

    await this.db
      .update(schema.outreachDrafts)
      .set({ status: "approved" })
      .where(and(
        eq(schema.outreachDrafts.organizationId, orgId),
        eq(schema.outreachDrafts.leadId, leadId),
        eq(schema.outreachDrafts.status, "pending"),
      ));
    const r = await this.sequence.start(orgId, leadId);
    if (!r.started) throw new BadRequestException(r.reason ?? "Could not start sequence");
    return { started: true };
  }

  /** Stop a lead's active sequence (manual halt). */
  async stopSequence(orgId: string, leadId: string) {
    await this.sequence.stop(orgId, leadId, "manual");
    await this.db.update(schema.leads).set({ outreachStatus: "drafts_ready" }).where(eq(schema.leads.id, leadId));
    return { stopped: true };
  }

  /** List all drafts, optionally filtered by lead or tier. */
  async listDrafts(orgId: string, opts?: { leadId?: string; tier?: string }) {
    const conditions = [eq(schema.outreachDrafts.organizationId, orgId)];
    if (opts?.leadId) conditions.push(eq(schema.outreachDrafts.leadId, opts.leadId));
    if (opts?.tier) conditions.push(eq(schema.outreachDrafts.tier, opts.tier as any));

    return this.db
      .select({
        id: schema.outreachDrafts.id,
        leadId: schema.outreachDrafts.leadId,
        tier: schema.outreachDrafts.tier,
        channel: schema.outreachDrafts.channel,
        step: schema.outreachDrafts.step,
        subject: schema.outreachDrafts.subject,
        body: schema.outreachDrafts.body,
        variant: schema.outreachDrafts.variant,
        createdAt: schema.outreachDrafts.createdAt,
        companyName: schema.companies.name,
      })
      .from(schema.outreachDrafts)
      .innerJoin(schema.leads, eq(schema.outreachDrafts.leadId, schema.leads.id))
      .innerJoin(schema.companies, eq(schema.leads.companyId, schema.companies.id))
      .where(and(...conditions))
      .orderBy(desc(schema.outreachDrafts.createdAt));
  }

  /** List sent emails. */
  async listSent(orgId: string, limit = 50) {
    return this.db
      .select()
      .from(schema.emails)
      .where(and(
        eq(schema.emails.organizationId, orgId),
        eq(schema.emails.direction, "outbound"),
      ))
      .orderBy(desc(schema.emails.sentAt))
      .limit(limit);
  }

  /** List replies (inbound emails). */
  async listReplies(orgId: string, limit = 50) {
    return this.db
      .select()
      .from(schema.emails)
      .where(and(
        eq(schema.emails.organizationId, orgId),
        eq(schema.emails.direction, "inbound"),
      ))
      .orderBy(desc(schema.emails.createdAt))
      .limit(limit);
  }

  /** Enqueue a draft for sending via Gmail. */
  async sendDraft(orgId: string, draftId: string) {
    const [draft] = await this.db
      .select()
      .from(schema.outreachDrafts)
      .where(and(
        eq(schema.outreachDrafts.id, draftId),
        eq(schema.outreachDrafts.organizationId, orgId),
      ))
      .limit(1);
    if (!draft) throw new NotFoundException("Draft not found");

    // Resolve the contact email.
    const [lead] = await this.db
      .select({
        id: schema.leads.id,
        primaryContactId: schema.leads.primaryContactId,
      })
      .from(schema.leads)
      .where(eq(schema.leads.id, draft.leadId))
      .limit(1);

    let recipientEmail: string | null = null;
    if (lead?.primaryContactId) {
      const [contact] = await this.db
        .select({ email: schema.contacts.email })
        .from(schema.contacts)
        .where(eq(schema.contacts.id, lead.primaryContactId))
        .limit(1);
      recipientEmail = contact?.email ?? null;
    }

    if (!recipientEmail) {
      throw new NotFoundException("No email found for this lead's contact");
    }

    await this.sendQueue.add("send_email", {
      kind: "send_email",
      organizationId: orgId,
      draftId: draft.id,
      leadId: draft.leadId,
      to: recipientEmail,
      subject: draft.subject,
      body: draft.body,
    });

    return { queued: true, draftId: draft.id, to: recipientEmail };
  }
}
