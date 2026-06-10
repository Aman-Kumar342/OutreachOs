import { Module } from "@nestjs/common";
import { ApifyWebhookController } from "./apify-webhook.controller";
import { ApifyWebhookService } from "./apify-webhook.service";

@Module({
  controllers: [ApifyWebhookController],
  providers: [ApifyWebhookService],
})
export class WebhooksModule {}
