import { Module } from "@nestjs/common";
import { DiscoverProcessor } from "./discover.processor";
import { ProcessDatasetProcessor } from "./process-dataset.processor";
import { ScoreProcessor } from "./score.processor";
import { DiscoverModule } from "../discover/discover.module";
import { BusinessModule } from "../business/business.module";

/**
 * One @Processor per BullMQ queue. Classification is inline in ProcessDataset.
 * Imports DiscoverModule (ResearchService) + BusinessModule (BusinessService)
 * so DiscoverProcessor can run prospect-research mode.
 */
@Module({
  imports: [DiscoverModule, BusinessModule],
  providers: [
    DiscoverProcessor,
    ProcessDatasetProcessor,
    ScoreProcessor,
  ],
})
export class PipelineModule {}
