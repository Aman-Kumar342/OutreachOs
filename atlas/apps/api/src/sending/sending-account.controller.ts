import { Body, Controller, Delete, Get, Param, Post } from "@nestjs/common";
import { ApiTags, ApiBearerAuth, ApiOperation } from "@nestjs/swagger";
import { CurrentUser } from "../auth/auth.decorator";
import type { AuthUser } from "../auth/auth.types";
import { SendingAccountService } from "./sending-account.service";

@ApiTags("sending-accounts")
@ApiBearerAuth()
@Controller("api/v1/sending-accounts")
export class SendingAccountController {
  constructor(private readonly accounts: SendingAccountService) {}

  @Get()
  @ApiOperation({ summary: "List sending mailboxes + today's capacity" })
  async list(@CurrentUser() user: AuthUser) {
    const [accounts, capacity] = await Promise.all([
      this.accounts.list(user.orgId),
      this.accounts.capacityToday(user.orgId),
    ]);
    return { data: { accounts, capacity } };
  }

  @Post("smtp")
  @ApiOperation({ summary: "Add an SMTP sending mailbox" })
  async addSmtp(
    @CurrentUser() user: AuthUser,
    @Body() body: { fromEmail: string; fromName?: string; host: string; port: number; user: string; pass: string; secure?: boolean; dailyCap?: number; imapHost?: string; imapPort?: number; imapSecure?: boolean },
  ) {
    return { data: await this.accounts.addSmtp(user.orgId, body) };
  }

  @Post(":id/status")
  @ApiOperation({ summary: "Set mailbox status (active | paused | warming)" })
  async setStatus(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: { status: string }) {
    return { data: await this.accounts.setStatus(user.orgId, id, body.status) };
  }

  @Post(":id/cap")
  @ApiOperation({ summary: "Set a mailbox's daily send cap" })
  async setCap(@CurrentUser() user: AuthUser, @Param("id") id: string, @Body() body: { dailyCap: number }) {
    return { data: await this.accounts.setCap(user.orgId, id, body.dailyCap) };
  }

  @Delete(":id")
  @ApiOperation({ summary: "Remove a sending mailbox" })
  async remove(@CurrentUser() user: AuthUser, @Param("id") id: string) {
    return { data: await this.accounts.remove(user.orgId, id) };
  }
}
