import { Injectable } from "@nestjs/common";
import type { ConnectorRuntime } from "@atlas/connectors";
import { LogWriterService } from "./log-writer.service";
import { BudgetGuardService } from "./budget-guard.service";

@Injectable()
export class RuntimeService {
  constructor(
    private readonly logWriter: LogWriterService,
    private readonly budgetGuard: BudgetGuardService,
  ) {}

  /** Build a ConnectorRuntime for passing to BaseConnector subclasses. */
  getRuntime(): ConnectorRuntime {
    return {
      log: this.logWriter.getWriter(),
      budget: this.budgetGuard.getGuard(),
    };
  }
}
