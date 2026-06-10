import { Global, Module } from "@nestjs/common";
import { LogWriterService } from "./log-writer.service";
import { BudgetGuardService } from "./budget-guard.service";
import { RuntimeService } from "./runtime.service";

@Global()
@Module({
  providers: [LogWriterService, BudgetGuardService, RuntimeService],
  exports: [LogWriterService, BudgetGuardService, RuntimeService],
})
export class RuntimeModule {}
