import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { IS_PUBLIC_KEY } from "./auth.decorator";
import { AuthService } from "./auth.service";
import type { AuthUser } from "./auth.types";

@Injectable()
export class SupabaseJwtGuard implements CanActivate {
  constructor(
    private readonly auth: AuthService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest();
    const header = request.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      throw new UnauthorizedException("Missing Bearer token");
    }
    const jwt = header.slice(7);

    const user = await this.auth.verifyToken(jwt);
    if (!user) {
      throw new UnauthorizedException("Invalid or expired token");
    }

    const membership = await this.auth.resolveOrg(user.id);
    if (!membership) {
      throw new UnauthorizedException("User has no organization");
    }

    const authUser: AuthUser = {
      userId: user.id,
      orgId: membership.orgId,
      role: membership.role,
      email: user.email,
    };
    request.user = authUser;
    return true;
  }
}
