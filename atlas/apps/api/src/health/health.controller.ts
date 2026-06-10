import { Controller, Get, Inject } from "@nestjs/common";
import { Public } from "../auth/auth.decorator";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { sql } from "drizzle-orm";

@Controller("health")
export class HealthController {
  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  @Public()
  @Get()
  async check() {
    const checks: Record<string, string> = {};
    try {
      await (this.db as any).execute(sql`SELECT 1`);
      checks.db = "up";
    } catch {
      checks.db = "down";
    }
    const allUp = Object.values(checks).every((v) => v === "up");
    return { status: allUp ? "ok" : "degraded", checks };
  }
}
