import { Global, Module } from "@nestjs/common";
import { SendingAccountService } from "./sending-account.service";
import { SendingAccountController } from "./sending-account.controller";
import { SendingPolicyService } from "./sending-policy.service";
import { SendingPolicyController } from "./sending-policy.controller";
import { SmtpClient } from "./smtp-client";
import { ImapClient } from "./imap-client";

@Global()
@Module({
  controllers: [SendingAccountController, SendingPolicyController],
  providers: [SendingAccountService, SendingPolicyService, SmtpClient, ImapClient],
  exports: [SendingAccountService, SendingPolicyService, ImapClient],
})
export class SendingModule {}
