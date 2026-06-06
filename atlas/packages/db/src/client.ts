import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema/index";

export type Db = ReturnType<typeof createDb>;

export interface CreateDbOptions {
  url: string;
  /** Max pool size. Workers should size conservatively per process. */
  max?: number;
  /** Idle timeout (s) before a connection is closed. */
  idleTimeout?: number;
}

/**
 * Single source of truth for instantiating the Drizzle client.
 * Web (Vercel serverless) should pass max=1; long-lived workers can use 10.
 */
export function createDb({ url, max = 10, idleTimeout = 20 }: CreateDbOptions) {
  const sql = postgres(url, {
    max,
    idle_timeout: idleTimeout,
    prepare: false,
  });
  return drizzle(sql, { schema });
}
