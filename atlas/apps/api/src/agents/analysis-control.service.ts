import { Global, Injectable, Module } from "@nestjs/common";

/**
 * In-memory cancellation flag for website-analysis runs. When "Stop all" is hit we record
 * the stop time per org; any job created at/before that time is treated as cancelled — the
 * processors check this and bail out, so even in-flight jobs abort their chain (persist /
 * opportunity / score) instead of continuing. Jobs enqueued AFTER a stop run normally.
 */
@Injectable()
export class AnalysisControlService {
  private stoppedAt = new Map<string, number>();

  stop(orgId: string): void {
    this.stoppedAt.set(orgId, Date.now());
  }

  /** True if a job added at jobTsMs predates the latest stop request for this org. */
  isStopped(orgId: string, jobTsMs: number): boolean {
    const t = this.stoppedAt.get(orgId);
    return t !== undefined && jobTsMs <= t;
  }
}

@Global()
@Module({
  providers: [AnalysisControlService],
  exports: [AnalysisControlService],
})
export class AnalysisControlModule {}
