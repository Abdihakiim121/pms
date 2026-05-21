import {
  Injectable,
  UnauthorizedException,
  ConflictException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { UsersService } from '../users/users.service';
import { RolesService } from '../roles/roles.service';
import { LoginDto } from './dto/login.dto';
import { JwtPayload } from '../../common/interfaces/jwt-payload.interface';
import type { JwtUserPayload } from '../../common/interfaces/jwt-user.interface';
import { Permission } from '../../common/enums';
import { User } from '../users/entities/user.entity';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly rolesService: RolesService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  async login(dto: LoginDto) {
    const user = await this.usersService.findByEmailWithPassword(
      dto.email.trim().toLowerCase(),
    );
    if (!user || !user.isActive) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const ok = await bcrypt.compare(dto.password, user.password);
    if (!ok) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const tokens = await this.issueTokens(user);

    await this.persistRefresh(user.id, tokens.refreshToken);

    return {
      user: this.usersService.sanitize(
        await this.usersService.ensureExists(user.id),
      ),
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  async logout(userId: number) {
    await this.usersService.setRefreshHash(userId, null);
    return { ok: true };
  }

  /** Current DB-backed profile + JWT permissions (aligned with guards). */
  async getMe(actor: JwtUserPayload) {
    const row = await this.usersService.ensureExists(actor.sub);
    if (!row.isActive) {
      throw new UnauthorizedException('Account is disabled');
    }
    return {
      ...this.usersService.sanitize(row),
      role: actor.role,
      permissions: actor.permissions,
    };
  }

  async refreshTokens(userId: number, refreshToken: string) {
    try {
      const payload = await this.jwtService.verifyAsync<{
        sub: number;
        type: string;
      }>(refreshToken, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });

      if (payload.type !== 'refresh' || payload.sub !== userId) {
        throw new UnauthorizedException();
      }
    } catch {
      throw new UnauthorizedException('Refresh token expired or invalid');
    }

    const user = await this.usersService.findActiveById(userId);
    if (!user || !user.hashedRefreshToken) {
      throw new UnauthorizedException('Session invalidated');
    }

    const refreshMatches = await bcrypt.compare(
      refreshToken,
      user.hashedRefreshToken,
    );
    if (!refreshMatches) {
      throw new UnauthorizedException('Refresh token mismatch');
    }

    const tokens = await this.issueTokens(user);
    await this.persistRefresh(user.id, tokens.refreshToken);

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  private async persistRefresh(userId: number, refreshToken: string) {
    const hash = await bcrypt.hash(refreshToken, 10);
    await this.usersService.setRefreshHash(userId, hash);
  }

  private async issueTokens(user: User) {
    const [permissions, roleEnum] = await Promise.all([
      this.rolesService.resolvePermissionsForUser(user),
      this.rolesService.getRoleEnumForRoleId(user.roleId),
    ]);

    const accessPayload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: roleEnum!,
      branchId: user.branchId ?? null,
      fullName: user.fullName,
      permissions,
      type: 'access',
    };

    const refreshPayload = {
      sub: user.id,
      type: 'refresh',
    };

    const accessExpiresIn =
      this.config.get<string>('JWT_ACCESS_EXPIRES') ?? '15m';
    const refreshExpiresIn =
      this.config.get<string>('JWT_REFRESH_EXPIRES') ?? '7d';

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(
        accessPayload as unknown as Record<string, unknown>,
        {
          secret: this.config.getOrThrow<string>('JWT_SECRET'),
          expiresIn: accessExpiresIn,
        } as unknown as Record<string, unknown>,
      ),
      this.jwtService.signAsync(refreshPayload, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
        expiresIn: refreshExpiresIn,
      } as unknown as Record<string, unknown>),
    ]);

    return { accessToken, refreshToken };
  }

  async seedDefaultSuperAdminIfRequested(): Promise<void> {
    if (process.env.SEED_SUPER_ADMIN !== 'true') return;

    const email = (
      process.env.SEED_SUPER_ADMIN_EMAIL ?? 'admin@pms.local'
    ).toLowerCase();

    const existing = await this.usersService.findByEmailWithPassword(email);
    if (existing) return;

    const password = process.env.SEED_SUPER_ADMIN_PASSWORD ?? 'ChangeMeNow!1';
    if (password === 'ChangeMeNow!1' && process.env.NODE_ENV === 'production') {
      throw new ConflictException(
        'Refusing unsafe default seed password in production. Set SEED_SUPER_ADMIN_PASSWORD.',
      );
    }

    // RolesModule.onModuleInit runs before AuthModule.onModuleInit, so the
    // built-in SUPER_ADMIN role is guaranteed to exist here.
    const roles = await this.rolesService.list();
    const sa = roles.find((r) => r.isSystem && r.name === 'SUPER_ADMIN');
    if (!sa) throw new Error('SUPER_ADMIN built-in role not found — ensure RolesModule initialises first');

    const hashed = await bcrypt.hash(password, 10);
    const saved = await this.usersService.save({
      email,
      password: hashed,
      fullName: process.env.SEED_SUPER_ADMIN_NAME ?? 'Super Administrator',
      isActive: true,
      branchId: null,
      roleId: sa.id,
    });

    await this.rolesService.assignRoleToUser(saved.id, sa.id);
  }
}
