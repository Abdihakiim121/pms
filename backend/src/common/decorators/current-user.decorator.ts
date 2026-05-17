import {
  ExecutionContext,
  createParamDecorator,
} from '@nestjs/common';
import { JwtUserPayload } from '../interfaces/jwt-user.interface';

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): JwtUserPayload =>
    ctx.switchToHttp().getRequest().user,
);
