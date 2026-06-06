import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  jsonb,
  bigint,
  uniqueIndex,
  index,
  timestamp,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { timestamps } from "./_columns";
import { tier, dataSource, runStatus } from "./enums";
import { organizations } from "./identity";
import { savedSearches } from "./search";

/**
 * Registry mapping (tier, source, country) -> actor + default input.
 * organization_id null = global default (seeded); per-org rows override.
 */
export const apifyActors = pgTable("apify_actors", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: uuid("organization_id").references(() => organizations.id, {
    onDelete: "cascade",
  }),
  actorId: text("actor_id").notNull(),
  label: text("label").notNull(),
  source: dataSource("source").notNull(),
  supportedTiers: tier("supported_tiers").array().notNull(),
  supportedCountries: text("supported_countries")
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  defaultInput: jsonb("default_input").notNull().default(sql`'{}'::jsonb`),
  /** JSON Schema for validating org-supplied inputs. */
  inputSchema: jsonb("input_schema"),
  /** Estimated cost in cents per 1k items, for budgeting. */
  costPer1kCents: integer("cost_per_1k_cents"),
  isEnabled: boolean("is_enabled").notNull().default(true),
  createdAt: timestamps.createdAt,
}, (t) => ({
  routingIdx: index("idx_actors_routing").on(t.source).where(sql`${t.isEnabled}`),
}));

export const apifyRuns = pgTable("apify_runs", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  actorRef: uuid("actor_ref").references(() => apifyActors.id, { onDelete: "set null" }),
  /** Idempotency: Apify's own run id is unique. */
  apifyRunId: text("apify_run_id"),
  savedSearchId: uuid("saved_search_id").references(() => savedSearches.id, {
    onDelete: "set null",
  }),
  tier: tier("tier"),
  input: jsonb("input").notNull().default(sql`'{}'::jsonb`),
  status: runStatus("status").notNull().default("queued"),
  itemCount: integer("item_count").default(0),
  costCents: bigint("cost_cents", { mode: "bigint" }).default(sql`0`),
  startedAt: timestamp("started_at", { withTimezone: true }),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  error: text("error"),
  createdAt: timestamps.createdAt,
}, (t) => ({
  apifyRunUq: uniqueIndex("uq_apify_runs_run_id")
    .on(t.apifyRunId)
    .where(sql`${t.apifyRunId} is not null`),
  orgIdx: index("idx_apify_runs_org").on(t.organizationId, t.createdAt),
  statusIdx: index("idx_apify_runs_status").on(t.status),
}));

export const apifyDatasets = pgTable("apify_datasets", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  apifyRunRef: uuid("apify_run_ref")
    .notNull()
    .references(() => apifyRuns.id, { onDelete: "cascade" }),
  apifyDatasetId: text("apify_dataset_id"),
  itemCount: integer("item_count").default(0),
  processedCount: integer("processed_count").default(0),
  invalidCount: integer("invalid_count").default(0),
  dedupMergedCount: integer("dedup_merged_count").default(0),
  status: runStatus("status").notNull().default("queued"),
  createdAt: timestamps.createdAt,
});
