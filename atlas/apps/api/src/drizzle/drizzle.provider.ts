import { Provider } from "@nestjs/common";
import { createDb } from "@atlas/db";
import { DRIZZLE } from "./drizzle.constants";
import { AtlasConfigService } from "../config/config.service";

export const drizzleProvider: Provider = {
  provide: DRIZZLE,
  inject: [AtlasConfigService],
  useFactory: (config: AtlasConfigService) => {
    return createDb({
      url: config.databaseUrl,
      max: 20,
      idleTimeout: 30,
    });
  },
};
