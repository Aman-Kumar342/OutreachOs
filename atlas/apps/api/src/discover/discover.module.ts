import { Module } from "@nestjs/common";
import { DiscoverController } from "./discover.controller";
import { DiscoverService } from "./discover.service";
import { SearchIntelService } from "./search-intel.service";
import { PlannerService } from "./planner.service";
import { ResearchService } from "./research.service";
import { BusinessModule } from "../business/business.module";

@Module({
  imports: [BusinessModule],
  controllers: [DiscoverController],
  providers: [DiscoverService, SearchIntelService, PlannerService, ResearchService],
  exports: [DiscoverService, ResearchService],
})
export class DiscoverModule {}
