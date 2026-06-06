import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  jsonb,
  bigint,
  date,
  customType,
  index,
  uniqueIndex,
  timestamp,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { timestamps } from "./_columns";
import { tier, agentKind, runStatus, connectorKind } from "./enums";
import { organizations } from "./identity";
import { leads } from "./leads";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return "bytea";
  },
});

export const agentRuns = pgTable("agent_runs", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  agent: agentKind("agent").notNull(),
  leadId: uuid("lead_id").references(() => leads.id, { onDelete: "cascade" }),
  /** pg-boss job id (text â€” not FK; queue tables managed separately). */
  jobId: text("job_id"),
  /** e.g. 'us.anthropic.claude-sonnet-4-6' | 'deepseek-v4-pro' */
  model: text("model"),
  tier: tier("tier"),
  status: runStatus("status").notNull().default("queued"),
  /** Pointer/payload for inputs (kept small; large blobs go to storage). */
  inputRef: jsonb("input_ref").notNull().default(sql`'{}'::jsonb`),
  outputRef: jsonb("output_ref").notNull().default(sql`'{}'::jsonb`),
  inputTokens: integer("input_tokens"),
  outputTokens: integer("output_tokens"),
  costCents: bigint("cost_cents", { mode: "bigint" }),
  latencyMs: integer("latency_ms"),
  error: text("error"),
  startedAt: timestamp("started_at", { withTimezone: true }),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  createdAt: timestamps.createdAt,
}, (t) => ({
  orgIdx: index("idx_agent_runs_org").on(t.organizationId, t.agent, t.createdAt),
}));

export const connectorLogs = pgTable("connector_logs", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: uuid("organization_id").references(() => organizations.id, {
    onDelete: "cascade",
  }),
  connector: connectorKind("connector").notNull(),
  /** e.g. 'gmail.send' | 'apify.runActor' */
  operation: text("operation").notNull(),
  status: runStatus("status").notNull(),
  requestMeta: jsonb("request_meta").default(sql`'{}'::jsonb`),
  responseMeta: jsonb("response_meta").default(sql`'{}'::jsonb`),
  retries: integer("retries").default(0),
  latencyMs: integer("latency_ms"),
  costCents: bigint("cost_cents", { mode: "bigint" }).default(sql`0`),
  error: text("error"),
  createdAt: timestamps.createdAt,
}, (t) => ({
  orgIdx: index("idx_connector_logs_org").on(t.organizationId, t.connector, t.createdAt),
}));

/**
 * Encrypted per-org connector credentials. Plaintext is NEVER stored.
 * encrypted_secret is AES-256-GCM ciphertext; the key lives in ATLAS_ENC_KEY (env / KMS).
 */
export const connectorCredentials = pgTable("connector_credentials", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  connector: connectorKind("connector").notNull(),
  label: text("label"),
  encryptedSecret: bytea("encrypted_secret").notNull(),
  /** Non-secret config: scopes, account ids, region, etc. */
  meta: jsonb("meta").notNull().default(sql`'{}'::jsonb`),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamps.createdAt,
}, (t) => ({
  uq: uniqueIndex("uq_connector_creds").on(t.organizationId, t.connector, t.label),
}));

export const usageLedger = pgTable("usage_ledger", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: uuid("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  /** Month bucket (first day of the month). */
  period: date("period").notNull(),
  connector: connectorKind("connector"),
  costCents: bigint("cost_cents", { mode: "bigint" }).notNull().default(sql`0`),
  units: bigint("units", { mode: "bigint" }).notNull().default(sql`0`),
  createdAt: timestamps.createdAt,
}, (t) => ({
  periodIdx: index("idx_usage_org_period").on(t.organizationId, t.period),
}));
