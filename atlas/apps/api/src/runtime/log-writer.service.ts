import { Inject, Injectable, Logger } from "@nestjs/common";
import type { LogWriter } from "@atlas/connectors";
import { DRIZZLE } from "../drizzle/drizzle.constants";
import type { Db } from "@atlas/db";
import { schema } from "@atlas/db";

@Injectable()
export class LogWriterService {
  private readonly logger = new Logger(LogWriterService.name);

  constructor(@Inject(DRIZZLE) private readonly db: Db) {}

  getWriter(): LogWriter {
    return async (line) => {
      try {
        await this.db.insert(schema.connectorLogs).values({
          organizationId: line.organizationId,
          connector: line.connector as any,
          operation: line.operation,
          status: line.status as any,
          requestMeta: line.requestMeta ?? {},
          responseMeta: line.responseMeta ?? {},
          retries: line.retries,
          latencyMs: line.latencyMs,
          costCents: BigInt(line.costCents ?? 0),
          error: line.error,
        });
      } catch (err) {
        this.logger.error("Failed to persist connector log", err);
      }
    };
  }
}
