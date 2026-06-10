import { Module } from "@nestjs/common";
import { ConnectorsController } from "./connectors.controller";
import { ConnectorsApiService } from "./connectors.service";

@Module({
  controllers: [ConnectorsController],
  providers: [ConnectorsApiService],
})
export class ConnectorsModule {}
