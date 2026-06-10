import { Module } from "@nestjs/common";
import { CampaignsController } from "./campaigns.controller";
import { CampaignsService } from "./campaigns.service";
import { ScheduleProcessor } from "./schedule.processor";
import { DiscoverModule } from "../discover/discover.module";

@Module({
  imports: [DiscoverModule],
  controllers: [CampaignsController],
  providers: [CampaignsService, ScheduleProcessor],
  exports: [CampaignsService],
})
export class CampaignsModule {}
