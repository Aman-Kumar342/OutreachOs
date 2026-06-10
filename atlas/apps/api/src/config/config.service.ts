import { Injectable } from "@nestjs/common";
import { z } from "zod";

const NestjsEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().url(),
  DIRECT_URL: z.string().url().optional(),
  SUPABASE_URL: z.string().url(),
  SUPABASE_ANON_KEY: z.string().min(20),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),
  ATLAS_ENC_KEY: z.string().min(10),
  REDIS_URL: z.string().default("redis://localhost:6379"),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
  SENTRY_DSN: z.string().url().optional(),
  WORKER_CONCURRENCY: z.coerce.number().int().positive().default(8),
  APIFY_TOKEN: z.string().optional(),
  ANTHROPIC_API_KEY: z.string().optional(),
  AWS_BEDROCK_API_KEY: z.string().optional(),
  AWS_BEDROCK_REGION: z.string().default("us-east-1"),
  DEEPSEEK_API_KEY: z.string().optional(),
  NVIDIA_API_KEY: z.string().optional(),
  HUNTER_API_KEY: z.string().optional(),
  PROSPEO_API_KEY: z.string().optional(),
  APOLLO_API_KEY: z.string().optional(),
  ROCKETREACH_API_KEY: z.string().optional(),
  // Google OAuth app credentials (app identity for the Gmail connect flow).
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_OAUTH_REDIRECT: z.string().default("http://localhost:4000/api/v1/connectors/gmail/oauth/callback"),
});

type NestjsEnv = z.infer<typeof NestjsEnvSchema>;

@Injectable()
export class AtlasConfigService {
  private readonly env: NestjsEnv;

  constructor() {
    const result = NestjsEnvSchema.safeParse(process.env);
    if (!result.success) {
      const issues = result.error.issues
        .map((i) => `  ${i.path.join(".")}: ${i.message}`)
        .join("\n");
      throw new Error(`Invalid environment:\n${issues}`);
    }
    this.env = result.data;
  }

  get nodeEnv() { return this.env.NODE_ENV; }
  get port() { return this.env.PORT; }
  get databaseUrl() { return this.env.DATABASE_URL; }
  get supabaseUrl() { return this.env.SUPABASE_URL; }
  get supabaseAnonKey() { return this.env.SUPABASE_ANON_KEY; }
  get supabaseServiceRoleKey() { return this.env.SUPABASE_SERVICE_ROLE_KEY; }
  get encKey() { return this.env.ATLAS_ENC_KEY; }
  get redisUrl() { return this.env.REDIS_URL; }
  get corsOrigin() { return this.env.CORS_ORIGIN; }
  get workerConcurrency() { return this.env.WORKER_CONCURRENCY; }
  get sentryDsn() { return this.env.SENTRY_DSN; }
  get bedrockApiKey() { return this.env.AWS_BEDROCK_API_KEY; }
  get bedrockRegion() { return this.env.AWS_BEDROCK_REGION; }
  get deepseekApiKey() { return this.env.DEEPSEEK_API_KEY; }
  get nvidiaApiKey() { return this.env.NVIDIA_API_KEY; }
  get hunterApiKey() { return this.env.HUNTER_API_KEY; }
  get prospeoApiKey() { return this.env.PROSPEO_API_KEY; }
  get apolloApiKey() { return this.env.APOLLO_API_KEY; }
  get rocketreachApiKey() { return this.env.ROCKETREACH_API_KEY; }
  get googleClientId() { return this.env.GOOGLE_CLIENT_ID; }
  get googleClientSecret() { return this.env.GOOGLE_CLIENT_SECRET; }
  get googleOAuthRedirect() { return this.env.GOOGLE_OAUTH_REDIRECT; }
  /** OpenAI-compatible base URL for the AI provider (NVIDIA NIM hosts DeepSeek V4). */
  get aiBaseUrl() { return "https://integrate.api.nvidia.com/v1"; }
  get anthropicApiKey() { return this.env.ANTHROPIC_API_KEY; }
  get apifyToken() { return this.env.APIFY_TOKEN; }
}
