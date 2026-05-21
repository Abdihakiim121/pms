import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Permission } from '../enums';
import { PERMISSIONS_KEY } from '../decorators/require-permission.decorator';
import type { JwtUserPayload } from '../interfaces/jwt-user.interface';

/**
 * Claim-based permission guard. Checks @RequirePermission() on handlers/controllers.
 * - No decorator → allow (public-after-auth endpoints)
 * - Permission.WILDCARD in user claims → allow all (super-admin)
 * - Otherwise all declared permissions must be present in the JWT claims
 */
@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Permission[]>(
      PERMISSIONS_KEY,
      [ctx.getHandler(), ctx.getClass()],
    );

    if (!required?.length) return true;

    const user = ctx.switchToHttp().getRequest().user as
      | JwtUserPayload
      | undefined;

    if (!user) throw new ForbiddenException('Unauthorized');

    if (user.permissions?.includes(Permission.WILDCARD)) return true;

    const hasAll = required.every((p) => user.permissions?.includes(p));
    if (!hasAll) throw new ForbiddenException('Insufficient permissions');

    return true;
  }
}
