import {
  pgTable,
  uuid,
  text,
  integer,
  jsonb,
  index,
  uniqueIndex,
  timestamp,
  customType,
  boolean,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return "bytea";
  },
});
import { timestamps } from "./_columns";
import { tier, outreachChannel } from "./enums";
import { organizations, users } from "./identity";
import { contacts } from "./companies";
import { leads } from "./leads";

export const outreachCampaigns = pgTable("outreach_campaigns", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  /** One row per campaign; tier targeting is an array (e.g. [A, B]). */
  targetTiers: tier("target_tiers").array().notNull(),
  channel: outreachChannel("channel").notNull().default("email"),
  savedSearchId: uuid("saved_search_id"),
  /** Per-tier template config. */
  template: jsonb("template").notNull().default(sql`'{}'::jsonb`),
  /** Touches/steps with delays. */
  sequence: jsonb("sequence").notNull().default(sql`'[]'::jsonb`),
  status: text("status").notNull().default("draft"),
  createdBy: uuid("created_by").references(() => users.id),
  ...timestamps,
});

export const outreachDrafts = pgTable("outreach_drafts", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  leadId: uuid("lead_id")
    .notNull()
    .references(() => leads.id, { onDelete: "cascade" }),
  campaignId: uuid("campaign_id").references(() => outreachCampaigns.id, {
    onDelete: "set null",
  }),
  tier: tier("tier").notNull(),
  channel: outreachChannel("channel").notNull(),
  /** Follow-up index within a sequence. */
  step: integer("step").notNull().default(1),
  subject: text("subject"),
  body: text("body"),
  /** 'loom_script' | 'dm' | 'proposal' | etc. */
  variant: text("variant"),
  /** pending | approved | scheduled | sent | skipped */
  status: text("status").notNull().default("pending"),
  /** Suggested day offset (from sequence start) this draft should go out — drives the
   * unified email + manual-LinkedIn cadence timeline. */
  sendOffsetDays: integer("send_offset_days"),
  /** When a follow-up draft is scheduled to send (set by the sequence engine). */
  sendAt: timestamp("send_at", { withTimezone: true }),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  /** Personalization evidence the agent used. */
  evidence: text("evidence"),
  agentRunId: uuid("agent_run_id"),
  createdAt: timestamps.createdAt,
}, (t) => ({
  leadIdx: index("idx_drafts_lead").on(t.leadId),
}));

/**
 * A mailbox we send cold outreach from. Multiple per org for volume + deliverability:
 * each has a daily cap and the sequence engine rotates across the healthy ones.
 */
export const sendingAccounts = pgTable("sending_accounts", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  /** gmail | smtp */
  type: text("type").notNull(),
  fromEmail: text("from_email").notNull(),
  fromName: text("from_name"),
  /** Encrypted JSON: Gmail token bundle, or SMTP {host,port,user,pass,secure}. */
  encryptedSecret: bytea("encrypted_secret").notNull(),
  /** Max cold sends per day for this mailbox (deliverability guardrail). */
  dailyCap: integer("daily_cap").notNull().default(35),
  sentToday: integer("sent_today").notNull().default(0),
  /** The date sentToday counts for (reset when the date rolls over). */
  sentDate: text("sent_date"),
  /** warming | active | paused | error */
  status: text("status").notNull().default("warming"),
  lastSentAt: timestamp("last_sent_at", { withTimezone: true }),
  lastError: text("last_error"),
  ...timestamps,
}, (t) => ({
  orgIdx: index("idx_sending_accounts_org").on(t.organizationId),
  emailUq: uniqueIndex("uq_sending_accounts_org_email").on(t.organizationId, t.fromEmail),
}));

/**
 * A LinkedIn account we send outreach from (connected via a provider like Unipile).
 * Mirrors sending_accounts but for LinkedIn: separate daily caps for connection
 * requests vs. messages, since LinkedIn rate-limits them independently.
 */
export const linkedinAccounts = pgTable("linkedin_accounts", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  /** Which provider drives this account. Only 'unipile' today. */
  provider: text("provider").notNull().default("unipile"),
  /** The provider's account id (e.g. Unipile account_id) — how we address the API. */
  providerAccountId: text("provider_account_id").notNull(),
  /** Display name + public profile of the connected LinkedIn identity. */
  name: text("name"),
  profileUrl: text("profile_url"),
  /** Encrypted provider creds JSON (reserved; Unipile auth lives on the connector). */
  encryptedSecret: bytea("encrypted_secret"),
  /** Conservative daily guardrails (LinkedIn bans aggressive automation). */
  connectCap: integer("connect_cap").notNull().default(25),
  msgCap: integer("msg_cap").notNull().default(50),
  /** Daily cap on READ actions (search pages + profile views) — LinkedIn's most-watched surface. */
  viewCap: integer("view_cap").notNull().default(80),
  connectsToday: integer("connects_today").notNull().default(0),
  msgsToday: integer("msgs_today").notNull().default(0),
  viewsToday: integer("views_today").notNull().default(0),
  /** The date the *Today counters apply to (reset when the date rolls over). */
  sentDate: text("sent_date"),
  /** warming | active | paused | error */
  status: text("status").notNull().default("active"),
  lastSentAt: timestamp("last_sent_at", { withTimezone: true }),
  lastError: text("last_error"),
  ...timestamps,
}, (t) => ({
  orgIdx: index("idx_linkedin_accounts_org").on(t.organizationId),
  acctUq: uniqueIndex("uq_linkedin_accounts_org_provider_acct").on(t.organizationId, t.providerAccountId),
}));

/**
 * Per-lead state of a LinkedIn outreach sequence. Separate from the email
 * sequence (a lead can run both at once). The flow is gated on connection
 * acceptance: invite_sent → (poll) → connected → messaging → completed.
 */
export const linkedinSequenceState = pgTable("linkedin_sequence_state", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  leadId: uuid("lead_id")
    .notNull()
    .references(() => leads.id, { onDelete: "cascade" }),
  /** invite_sent | connected | messaging | completed | stopped | paused | failed */
  status: text("status").notNull().default("invite_sent"),
  /** Which LinkedIn account this sequence sends from. */
  linkedinAccountId: uuid("linkedin_account_id"),
  /** The prospect's provider person id + the chat once a thread exists. */
  providerProfileId: text("provider_profile_id"),
  chatId: text("chat_id"),
  profileUrl: text("profile_url"),
  /** Number of DMs already sent (the connection request is step 0). */
  currentStep: integer("current_step").notNull().default(0),
  totalSteps: integer("total_steps").notNull().default(1),
  invitedAt: timestamp("invited_at", { withTimezone: true }),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  nextSendAt: timestamp("next_send_at", { withTimezone: true }),
  lastSentAt: timestamp("last_sent_at", { withTimezone: true }),
  lastError: text("last_error"),
  ...timestamps,
}, (t) => ({
  leadUq: uniqueIndex("uq_li_seq_state_lead").on(t.leadId),
}));

/**
 * Persistent store of people discovered via LinkedIn search — LinkedIn Studio's OWN list, independent
 * of the shared candidate pool / qualifier. A discovery is made actionable by promoting it to a lead
 * (a synthetic per-person company + lead), at which point status='promoted' and leadId is set.
 */
export const linkedinDiscoveries = pgTable("linkedin_discoveries", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  /** LinkedIn public_identifier (vanity slug) — the stable per-person key. */
  handle: text("handle").notNull(),
  person: text("person"),
  title: text("title"),
  company: text("company"),
  location: text("location"),
  url: text("url"),
  niche: text("niche"),
  /** new | promoted | dismissed */
  status: text("status").notNull().default("new"),
  /** The lead created when promoted (null until promoted). */
  leadId: uuid("lead_id"),
  discoveredAt: timestamp("discovered_at", { withTimezone: true }).notNull().defaultNow(),
  ...timestamps,
}, (t) => ({
  handleUq: uniqueIndex("uq_li_discovery_org_handle").on(t.organizationId, t.handle),
  orgStatusIdx: index("idx_li_discovery_org_status").on(t.organizationId, t.status),
}));

/** Per-lead state of an active outreach follow-up sequence. */
export const outreachSequenceState = pgTable("outreach_sequence_state", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  leadId: uuid("lead_id")
    .notNull()
    .references(() => leads.id, { onDelete: "cascade" }),
  /** active | paused | stopped | completed */
  status: text("status").notNull().default("active"),
  channel: outreachChannel("channel").notNull().default("email"),
  currentStep: integer("current_step").notNull().default(1),
  totalSteps: integer("total_steps").notNull().default(1),
  /** Which mailbox this lead's sequence sends from (rotation pins one per lead). */
  sendingAccountId: uuid("sending_account_id"),
  threadId: text("thread_id"),
  nextSendAt: timestamp("next_send_at", { withTimezone: true }),
  lastSentAt: timestamp("last_sent_at", { withTimezone: true }),
  /** Replies at or before this instant are ignored by the stop-on-reply guard (set when a
   * rule snoozes/reschedules a lead so the triggering reply doesn't immediately re-stop it). */
  replyWatermark: timestamp("reply_watermark", { withTimezone: true }),
  ...timestamps,
}, (t) => ({
  leadUq: uniqueIndex("uq_seq_state_lead").on(t.leadId),
}));

export const emails = pgTable("emails", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  leadId: uuid("lead_id").references(() => leads.id, { onDelete: "cascade" }),
  contactId: uuid("contact_id").references(() => contacts.id, { onDelete: "set null" }),
  /** email | linkedin — which channel this message went over. */
  channel: text("channel").notNull().default("email"),
  /** outbound | inbound */
  direction: text("direction").notNull(),
  providerMessageId: text("provider_message_id"),
  threadId: text("thread_id"),
  subject: text("subject"),
  body: text("body"),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  openedAt: timestamp("opened_at", { withTimezone: true }),
  repliedAt: timestamp("replied_at", { withTimezone: true }),
  /** sent | delivered | bounced | replied */
  status: text("status"),
  /** Inbound replies only: positive | negative | neutral | auto_reply (AI-classified). */
  sentiment: text("sentiment"),
  intentSummary: text("intent_summary"),
  createdAt: timestamps.createdAt,
}, (t) => ({
  leadIdx: index("idx_emails_lead").on(t.leadId, t.createdAt),
  threadIdx: index("idx_emails_thread").on(t.threadId),
}));

export const meetings = pgTable("meetings", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  leadId: uuid("lead_id").references(() => leads.id, { onDelete: "cascade" }),
  contactId: uuid("contact_id").references(() => contacts.id, { onDelete: "set null" }),
  title: text("title"),
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
  durationMin: integer("duration_min"),
  /** URL or address. */
  location: text("location"),
  status: text("status").default("scheduled"),
  notes: text("notes"),
  createdAt: timestamps.createdAt,
}, (t) => ({
  leadIdx: index("idx_meetings_lead").on(t.leadId),
}));

export const tasks = pgTable("tasks", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  leadId: uuid("lead_id").references(() => leads.id, { onDelete: "cascade" }),
  assigneeUserId: uuid("assignee_user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  title: text("title").notNull(),
  description: text("description"),
  dueAt: timestamp("due_at", { withTimezone: true }),
  status: text("status").notNull().default("open"),
  priority: text("priority").default("normal"),
  createdAt: timestamps.createdAt,
}, (t) => ({
  assigneeIdx: index("idx_tasks_assignee").on(t.assigneeUserId, t.status),
}));

export const notes = pgTable("notes", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  leadId: uuid("lead_id").references(() => leads.id, { onDelete: "cascade" }),
  authorUserId: uuid("author_user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  body: text("body").notNull(),
  createdAt: timestamps.createdAt,
});

/** Unified audit-trail timeline. */
export const activities = pgTable("activities", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  leadId: uuid("lead_id").references(() => leads.id, { onDelete: "cascade" }),
  /** user | agent | system */
  actorType: text("actor_type").notNull(),
  actorId: text("actor_id"),
  /** stage_changed | email_sent | audit_generated | ... */
  verb: text("verb").notNull(),
  meta: jsonb("meta").notNull().default(sql`'{}'::jsonb`),
  createdAt: timestamps.createdAt,
}, (t) => ({
  leadIdx: index("idx_activities_lead").on(t.leadId, t.createdAt),
  orgTimeIdx: index("idx_activities_org_time").on(t.organizationId, t.createdAt),
}));

/** Suppression list — addresses/domains we must never email (unsubscribes, bounces, manual). */
export const suppressions = pgTable("suppressions", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  /** Lowercased email OR bare domain. */
  value: text("value").notNull(),
  /** email | domain */
  kind: text("kind").notNull().default("email"),
  /** unsubscribe | bounce | complaint | manual */
  reason: text("reason"),
  createdAt: timestamps.createdAt,
}, (t) => ({
  uq: uniqueIndex("uq_suppressions_org_value").on(t.organizationId, t.value),
  orgIdx: index("idx_suppressions_org").on(t.organizationId),
}));

/**
 * Auto-reply rules — deterministic rules evaluated on every inbound reply (in
 * ReplyRoutingService) BEFORE the default sentiment routing. First match by
 * priority wins. Lets the user codify "if they say X, do Y" without an LLM.
 */
export const autoReplyRules = pgTable("auto_reply_rules", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  enabled: boolean("enabled").notNull().default(true),
  /** Lower runs first. */
  priority: integer("priority").notNull().default(100),
  /** keyword | regex | sentiment | any */
  matchType: text("match_type").notNull().default("keyword"),
  /** comma-separated keywords, a regex source, or a sentiment value */
  matchValue: text("match_value").notNull().default(""),
  /** suppress | stop | handoff | reschedule | draft_reply */
  action: text("action").notNull(),
  /** action parameter: days for reschedule, note for draft_reply, etc. */
  actionParam: text("action_param"),
  createdAt: timestamps.createdAt,
}, (t) => ({
  orgIdx: index("idx_auto_reply_rules_org").on(t.organizationId),
}));
