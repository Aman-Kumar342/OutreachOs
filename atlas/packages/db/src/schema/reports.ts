import {
  pgTable,
  uuid,
  text,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { timestamps, vector } from "./_columns";
import { reportKind } from "./enums";
import { organizations } from "./identity";
import { leads } from "./leads";

export const researchReports = pgTable("research_reports", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  kind: reportKind("kind").notNull(),
  title: text("title").notNull(),
  summary: text("summary"),
  /** Structured sections. */
  body: jsonb("body").notNull().default(sql`'{}'::jsonb`),
  docUrl: text("doc_url"),
  /** Nullable â€” market-wide reports aren't lead-scoped. */
  leadId: uuid("lead_id").references(() => leads.id, { onDelete: "cascade" }),
  agentRunId: uuid("agent_run_id"),
  createdAt: timestamps.createdAt,
}, (t) => ({
  orgKindIdx: index("idx_reports_org_kind").on(t.organizationId, t.kind, t.createdAt),
}));

export const trendReports = pgTable("trend_reports", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  industry: text("industry"),
  /** e.g. '2026-W23' */
  period: text("period"),
  signals: jsonb("signals").notNull().default(sql`'[]'::jsonb`),
  summary: text("summary"),
  agentRunId: uuid("agent_run_id"),
  createdAt: timestamps.createdAt,
});

export const contentLibrary = pgTable("content_library", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  /** newsletter | template | snippet | swipe */
  kind: text("kind").notNull(),
  title: text("title"),
  body: text("body"),
  tags: text("tags").array(),
  /** pgvector embedding for RAG retrieval. */
  embedding: vector("embedding", 1536),
  createdAt: timestamps.createdAt,
});
