import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import type {
  AuthUser,
  JwtPayload,
} from '../../../common/interfaces/jwt-payload.interface';
import { ROLE_PERMISSIONS } from '../../../common/constants/role-permissions.constant';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>('JWT_SECRET'),
    });
  }

  /**
   * Stateless validation — trusts the signed token and hydrates the request
   * user from claims without a database round-trip. Deactivated users keep
   * access until token expiry; rotate `JWT_SECRET` for instant revocation.
   */
  validate(payload: JwtPayload): AuthUser {
    if (payload.type && payload.type !== 'access') {
      throw new UnauthorizedException('Invalid access token');
    }

    const sub =
      typeof payload.sub === 'number' ? payload.sub : Number(payload.sub);

    const permissions =
      payload.permissions ?? ROLE_PERMISSIONS[payload.role] ?? [];

    return {
      sub,
      id: sub,
      email: payload.email,
      role: payload.role,
      branchId: payload.branchId ?? null,
      fullName: payload.fullName ?? '',
      permissions,
    };
  }
}
