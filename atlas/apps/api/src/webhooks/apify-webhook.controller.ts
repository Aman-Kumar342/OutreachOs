import { Body, Controller, Post, Logger } from "@nestjs/common";
import { ApiTags, ApiOperation } from "@nestjs/swagger";
import { Public } from "../auth/auth.decorator";
import { ApifyWebhookService } from "./apify-webhook.service";

@ApiTags("webhooks")
@Controller("api/webhooks")
export class ApifyWebhookController {
  private readonly logger = new Logger(ApifyWebhookController.name);

  constructor(private readonly webhookService: ApifyWebhookService) {}

  @Public()
  @Post("apify")
  @ApiOperation({ summary: "Apify run-finished webhook (no auth, signature-verified)" })
  async handleApify(@Body() body: Record<string, any>) {
    const actorRunId =
      body.eventData?.actorRunId ??
      body.resource?.actorRunId ??
      body.actorRunId;
    const eventType = body.eventType ?? body.resource?.eventType;

    if (!actorRunId) {
      this.logger.warn("Apify webhook missing actorRunId");
      return { error: "missing actorRunId" };
    }

    return this.webhookService.handleRunFinished({ eventType, actorRunId });
  }
}
