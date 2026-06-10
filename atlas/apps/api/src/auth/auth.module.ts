import { Global, Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { AuthService } from "./auth.service";
import { SupabaseJwtGuard } from "./auth.guard";

@Global()
@Module({
  providers: [
    AuthService,
    { provide: APP_GUARD, useClass: SupabaseJwtGuard },
  ],
  exports: [AuthService],
})
export class AuthModule {}
