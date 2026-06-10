import { Module } from "@nestjs/common";
import { ScoutService } from "./scout.service";
import { ScoutController } from "./scout.controller";
import { LeadgenService } from "./leadgen.service";
import { LeadgenController } from "./leadgen.controller";
import { EnrichmentModule } from "../enrichment/enrichment.module";

/**
 * Lead-gen surface. The SCOUT half deliberately depends on NOTHING from the
 * discovery/enrich Apify path (ScoutService injects only the DB; sources are plain
 * fetch) — that structural isolation guarantees a pre-qualification candidate can
 * never trigger a paid actor. The LEADGEN half (promote/deepen) runs AFTER the
 * Claude qualifier has tiered candidates, so it may use the paid enrichment chain.
 */
@Module({
  imports: [EnrichmentModule],
  controllers: [ScoutController, LeadgenController],
  providers: [ScoutService, LeadgenService],
  exports: [ScoutService, LeadgenService],
})
export class ScoutModule {}
