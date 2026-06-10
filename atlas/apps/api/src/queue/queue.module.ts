import { Global, Module } from "@nestjs/common";
import { BullModule } from "@nestjs/bullmq";
import { FlowProducer } from "bullmq";
import { AtlasConfigService } from "../config/config.service";
import { QUEUE_NAMES, FLOW_PRODUCER, DEFAULT_JOB_OPTIONS } from "./queue.constants";
import { buildRedisConnection } from "./redis-connection";

@Global()
@Module({
  imports: [
    BullModule.forRootAsync({
      inject: [AtlasConfigService],
      useFactory: (config: AtlasConfigService) => ({
        connection: buildRedisConnection(config.redisUrl),
        defaultJobOptions: DEFAULT_JOB_OPTIONS,
      }),
    }),
    ...QUEUE_NAMES.map((name) =>
      BullModule.registerQueue({ name }),
    ),
  ],
  providers: [
    {
      provide: FLOW_PRODUCER,
      inject: [AtlasConfigService],
      useFactory: (config: AtlasConfigService) => {
        return new FlowProducer({ connection: buildRedisConnection(config.redisUrl) });
      },
    },
  ],
  exports: [
    BullModule,
    FLOW_PRODUCER,
  ],
})
export class QueueModule {}
