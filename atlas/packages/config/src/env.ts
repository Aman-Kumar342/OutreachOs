import { z } from "zod";

/**
 * Env schemas split by audience. The web tier should never see the worker's
 * platform-fallback API keys; the worker should never see Next.js public vars.
 * Each loader parses its slice and throws on missing/malformed input.
 */

const Base = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  SENTRY_DSN: z.string().url().optional(),
});

const Supabase = z.object({
  SUPABASE_URL: z.string().url(),
  SUPABASE_ANON_KEY: z.string().min(20),
});

const ServerDb = z.object({
  DATABASE_URL: z.string().url(),
  DIRECT_URL: z.string().url().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
});

const Crypto = z.object({
  /** base64-encoded 32-byte key for AES-256-GCM envelope encryption. */
  ATLAS_ENC_KEY: z.string().refine(
    (s) => {
      try {
        return Buffer.from(s, "base64").length === 32;
      } catch {
        return false;
      }
    },
    { message: "ATLAS_ENC_KEY must be base64-encoded 32 bytes (256 bits)" },
  ),
});

const PlatformProviders = z.object({
  /** Platform-managed fallback secrets (used in managed-keys mode). Optional in BYO mode. */
  APIFY_TOKEN: z.string().optional(),
  ANTHROPIC_API_KEY: z.string().optional(),
  AWS_BEDROCK_API_KEY: z.string().optional(),
  AWS_BEDROCK_REGION: z.string().default("us-east-1"),
  DEEPSEEK_API_KEY: z.string().optional(),
});

const Worker = z.object({
  WORKER_CONCURRENCY: z.coerce.number().int().positive().default(8),
  QUEUE_NAME_PREFIX: z.string().default("atlas"),
});

const WebEnvSchema = Base.merge(Supabase);
const ServerEnvSchema = Base.merge(Supabase).merge(ServerDb).merge(Crypto);
const WorkerEnvSchema = ServerEnvSchema.merge(PlatformProviders).merge(Worker);

export type WebEnv = z.infer<typeof WebEnvSchema>;
export type ServerEnv = z.infer<typeof ServerEnvSchema>;
export type WorkerEnv = z.infer<typeof WorkerEnvSchema>;

function parse<T>(schema: z.ZodType<T>, source: NodeJS.ProcessEnv, label: string): T {
  const result = schema.safeParse(source);
  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `  - ${i.path.join(".") || "(root)"}: ${i.message}`)
      .join("\n");
    throw new Error(`Invalid ${label} environment:\n${issues}`);
  }
  return result.data;
}

/** Public/browser-safe vars (only NEXT_PUBLIC_* should be exposed to client). */
export const loadWebEnv = (env: NodeJS.ProcessEnv = process.env): WebEnv =>
  parse(WebEnvSchema, env, "web");

/** Server-side (RSC, route handlers, server actions). Includes service role + DB. */
export const loadServerEnv = (env: NodeJS.ProcessEnv = process.env): ServerEnv =>
  parse(ServerEnvSchema, env, "server");

/** Worker process — everything above plus platform fallback provider keys. */
export const loadWorkerEnv = (env: NodeJS.ProcessEnv = process.env): WorkerEnv =>
  parse(WorkerEnvSchema, env, "worker");
