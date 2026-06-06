import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  jsonb,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { timestamps } from "./_columns";
import { tier, scheduleCadence } from "./enums";
import { organizations, users } from "./identity";

export const savedSearches = pgTable("saved_searches", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  /** e.g. "Dental AU Tier A" */
  name: text("name").notNull(),
  /** Min one tier required (enforced at API + UI). */
  tiers: tier("tiers").array().notNull(),
  countries: text("countries").array().notNull().default(sql`'{}'::text[]`),
  /** no_chatbot | no_booking | no_crm | no_lead_capture */
  aiGaps: text("ai_gaps").array().notNull().default(sql`'{}'::text[]`),
  minScore: integer("min_score").notNull().default(0),
  query: text("query"),
  /** Extensible filter bag. */
  filters: jsonb("filters").notNull().default(sql`'{}'::jsonb`),
  cadence: scheduleCadence("cadence").notNull().default("manual"),
  /** e.g. '0 7 * * 1' (Mon 07:00) */
  cron: text("cron"),
  timezone: text("timezone").default("UTC"),
  isActive: boolean("is_active").notNull().default(true),
  lastRunAt: timestamp("last_run_at", { withTimezone: true }),
  nextRunAt: timestamp("next_run_at", { withTimezone: true }),
  createdBy: uuid("created_by").references(() => users.id),
  ...timestamps,
}, (t) => ({
  activeIdx: index("idx_saved_searches_active").on(
    t.organizationId,
    t.isActive,
    t.nextRunAt,
  ),
}));
