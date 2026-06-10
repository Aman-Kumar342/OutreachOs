import { Module } from "@nestjs/common";
import { LeadsController } from "./leads.controller";
import { LeadsService } from "./leads.service";
import { LeadDetailController } from "./lead-detail.controller";
import { LeadDetailService } from "./lead-detail.service";

@Module({
  controllers: [LeadsController, LeadDetailController],
  providers: [LeadsService, LeadDetailService],
  exports: [LeadsService, LeadDetailService],
})
export class LeadsModule {}
