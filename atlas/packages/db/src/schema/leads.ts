import {
  pgTable,
  uuid,
  text,
  numeric,
  bigint,
  jsonb,
  uniqueIndex,
  index,
  timestamp,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { timestamps, softDelete } from "./_columns";
import { tier, pipelineStage, leadStatus } from "./enums";
import { organizations, users } from "./identity";
import { companies, contacts } from "./companies";

export const leads = pgTable("leads", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  companyId: uuid("company_id")
    .notNull()
    .references(() => companies.id, { onDelete: "cascade" }),
  primaryContactId: uuid("primary_contact_id").references(() => contacts.id, {
    onDelete: "set null",
  }),
  tier: tier("tier").notNull(),
  pipelineStage: pipelineStage("pipeline_stage").notNull().default("lead_found"),
  status: leadStatus("status").notNull().default("active"),
  ownerUserId: uuid("owner_user_id").references(() => users.id, { onDelete: "set null" }),
  /** Denormalized from the latest lead_scores snapshot for fast grid reads. */
  overallScore: numeric("overall_score", { precision: 5, scale: 2 }),
  aiOpportunityScore: numeric("ai_opportunity_score", { precision: 5, scale: 2 }),
  budgetScore: numeric("budget_score", { precision: 5, scale: 2 }),
  priorityScore: numeric("priority_score", { precision: 5, scale: 2 }),
  /** Revenue potential estimate in cents. */
  estMonthlyValueCents: bigint("est_monthly_value_cents", { mode: "bigint" }),
  /** Denorm summary of top opps for the results grid. */
  topOpportunities: jsonb("top_opportunities").notNull().default(sql`'[]'::jsonb`),
  /** saved_searches.id that produced this lead (nullable). */
  discoveredVia: uuid("discovered_via"),
  /** Raw search query / niche that surfaced this lead — used to group the leads grid. */
  discoveryQuery: text("discovery_query"),
  /** Website-analysis pipeline state: queued | analyzing | done | failed (null = never run). */
  analysisStatus: text("analysis_status"),
  analysisCompletedAt: timestamp("analysis_completed_at", { withTimezone: true }),
  /** Outreach pipeline state: preparing | enriching | no_contact | drafts_ready |
   *  sequence_active | awaiting_reply | replied | needs_handoff | closed_lost (null = none). */
  outreachStatus: text("outreach_status"),
  /** LinkedIn channel state (independent of email): li_drafts_ready | li_invite_sent |
   *  li_connected | li_messaging | li_completed | li_replied | li_needs_handoff |
   *  li_no_profile | li_stopped (null = none). */
  linkedinStatus: text("linkedin_status"),
  /** Recommended asset to build/offer this lead: { type, title, description, effort, why }. */
  suggestedAsset: jsonb("suggested_asset"),
  lastActivityAt: timestamp("last_activity_at", { withTimezone: true }),
  ...timestamps,
  ...softDelete,
}, (t) => ({
  companyUq: uniqueIndex("uq_leads_org_company").on(t.organizationId, t.companyId),
  stageTierIdx: index("idx_leads_org_stage_tier").on(
    t.organizationId,
    t.pipelineStage,
    t.tier,
  ),
  scoreIdx: index("idx_leads_org_score").on(t.organizationId, t.overallScore),
  ownerIdx: index("idx_leads_owner").on(t.ownerUserId),
}));

/** Versioned score snapshots; latest fields are denormalized onto leads. */
export const leadScores = pgTable("lead_scores", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  leadId: uuid("lead_id")
    .notNull()
    .references(() => leads.id, { onDelete: "cascade" }),
  tier: tier("tier").notNull(),
  icpScore: numeric("icp_score", { precision: 5, scale: 2 }).notNull(),
  opportunityScore: numeric("opportunity_score", { precision: 5, scale: 2 }).notNull(),
  budgetScore: numeric("budget_score", { precision: 5, scale: 2 }).notNull(),
  aiReadinessScore: numeric("ai_readiness_score", { precision: 5, scale: 2 }).notNull(),
  automationPotentialScore: numeric("automation_potential_score", {
    precision: 5,
    scale: 2,
  }).notNull(),
  priorityScore: numeric("priority_score", { precision: 5, scale: 2 }).notNull(),
  overallScore: numeric("overall_score", { precision: 5, scale: 2 }).notNull(),
  /** The exact weights applied (per-tier; varies for transparency/audit). */
  weights: jsonb("weights").notNull(),
  /** Per-dimension explanation produced by the scoring engine. */
  rationale: jsonb("rationale").notNull().default(sql`'{}'::jsonb`),
  agentRunId: uuid("agent_run_id"),
  createdAt: timestamps.createdAt,
}, (t) => ({
  leadIdx: index("idx_lead_scores_lead").on(t.leadId, t.createdAt),
}));
