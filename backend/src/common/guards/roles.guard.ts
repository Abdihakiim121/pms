import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from '../constants/meta-keys.const';
import { Role } from '../enums';
import { JwtUserPayload } from '../interfaces/jwt-user.interface';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!required || required.length === 0) {
      return true;
    }

    const user = context.switchToHttp().getRequest().user as
      | JwtUserPayload
      | undefined;

    if (!user) throw new ForbiddenException();

    const match = required.includes(user.role);
    if (!match) {
      throw new ForbiddenException('Insufficient role privileges');
    }
    return true;
  }
}
