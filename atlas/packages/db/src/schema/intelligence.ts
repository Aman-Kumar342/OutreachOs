import {
  pgTable,
  uuid,
  text,
  boolean,
  integer,
  numeric,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { timestamps } from "./_columns";
import { dataSource } from "./enums";
import { organizations } from "./identity";
import { companies, contacts } from "./companies";
import { leads } from "./leads";

export const websiteAudits = pgTable("website_audits", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  companyId: uuid("company_id")
    .notNull()
    .references(() => companies.id, { onDelete: "cascade" }),
  leadId: uuid("lead_id").references(() => leads.id, { onDelete: "cascade" }),
  hasWebsite: boolean("has_website").notNull(),
  healthScore: numeric("health_score", { precision: 5, scale: 2 }),
  seoScore: numeric("seo_score", { precision: 5, scale: 2 }),
  conversionScore: numeric("conversion_score", { precision: 5, scale: 2 }),
  aiOpportunityScore: numeric("ai_opportunity_score", { precision: 5, scale: 2 }),
  mobileScore: numeric("mobile_score", { precision: 5, scale: 2 }),
  /** Design / UX / SEO / mobile narrative findings. */
  findings: jsonb("findings").notNull().default(sql`'{}'::jsonb`),
  /** { chatbot, booking, crm, lead_capture, live_chat, analytics, payment } */
  detectedSystems: jsonb("detected_systems").notNull().default(sql`'{}'::jsonb`),
  /** Ranked gaps with revenue-impact estimates. */
  opportunities: jsonb("opportunities").notNull().default(sql`'[]'::jsonb`),
  /** Exported Google Doc / Drive URL. */
  reportDocUrl: text("report_doc_url"),
  agentRunId: uuid("agent_run_id"),
  createdAt: timestamps.createdAt,
}, (t) => ({
  companyIdx: index("idx_audits_company").on(t.companyId, t.createdAt),
}));

export const competitors = pgTable("competitors", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  /** The prospect whose competitors these are. */
  companyId: uuid("company_id")
    .notNull()
    .references(() => companies.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  domain: text("domain"),
  services: jsonb("services").default(sql`'[]'::jsonb`),
  offers: jsonb("offers").default(sql`'[]'::jsonb`),
  pricing: jsonb("pricing").default(sql`'{}'::jsonb`),
  swot: jsonb("swot").default(sql`'{}'::jsonb`),
  marketGaps: jsonb("market_gaps").default(sql`'[]'::jsonb`),
  agentRunId: uuid("agent_run_id"),
  createdAt: timestamps.createdAt,
}, (t) => ({
  companyIdx: index("idx_competitors_company").on(t.companyId),
}));

export const socialProfiles = pgTable("social_profiles", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  companyId: uuid("company_id").references(() => companies.id, { onDelete: "cascade" }),
  contactId: uuid("contact_id").references(() => contacts.id, { onDelete: "cascade" }),
  platform: dataSource("platform").notNull(),
  handle: text("handle"),
  url: text("url"),
  followers: integer("followers"),
  bio: text("bio"),
  /** Themes, cadence, tone, recent posts. */
  contentIntel: jsonb("content_intel").default(sql`'{}'::jsonb`),
  /** Hiring, funding, complaints about manual work, etc. */
  buyingSignals: jsonb("buying_signals").default(sql`'[]'::jsonb`),
  agentRunId: uuid("agent_run_id"),
  createdAt: timestamps.createdAt,
}, (t) => ({
  companyIdx: index("idx_social_company").on(t.companyId),
  contactIdx: index("idx_social_contact").on(t.contactId),
}));
