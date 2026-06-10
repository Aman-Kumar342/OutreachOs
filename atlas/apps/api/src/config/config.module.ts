import { Global, Module } from "@nestjs/common";
import { AtlasConfigService } from "./config.service";

@Global()
@Module({
  providers: [AtlasConfigService],
  exports: [AtlasConfigService],
})
export class AtlasConfigModule {}
