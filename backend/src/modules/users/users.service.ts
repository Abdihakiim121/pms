import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { Role as RoleEntity } from '../roles/entities/role.entity';
import { User } from './entities/user.entity';
import { JwtUserPayload } from '../../common/interfaces/jwt-user.interface';
import { resolveEffectiveBranchScope } from '../../common/helpers/branch-scope-user.helper';
import { Role } from '../../common/enums';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { RolesService } from '../roles/roles.service';

const LEGACY_BY_BUILTIN_ROLE_NAME: Record<string, Role> = {
  SUPER_ADMIN: Role.SUPER_ADMIN,
  BRANCH_ADMIN: Role.BRANCH_ADMIN,
  ACCOUNTANT: Role.ACCOUNTANT,
  PROPERTY_MANAGER: Role.PROPERTY_MANAGER,
  STAFF: Role.STAFF,
};

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly rolesService: RolesService,
  ) {}

  private assertNotBranchAdminOnSuperTarget(
    actor: JwtUserPayload,
    targetRole: Role,
  ) {
    if (actor.role === Role.SUPER_ADMIN) return;
    if (targetRole === Role.SUPER_ADMIN) {
      throw new ForbiddenException('Cannot manage super administrator accounts');
    }
  }

  private async assertAssignableRoleEntity(
    actor: JwtUserPayload,
    roleEntity: RoleEntity,
    targetBranchId: number | null,
  ): Promise<void> {
    if (actor.role === Role.SUPER_ADMIN) return;

    if (roleEntity.isSystem && roleEntity.name === 'SUPER_ADMIN') {
      throw new ForbiddenException('Cannot assign SUPER_ADMIN role');
    }
    if (!roleEntity.isSystem) {
      if (
        roleEntity.branchId !== null &&
        roleEntity.branchId !== targetBranchId
      ) {
        throw new ForbiddenException(
          'Custom role belongs to another branch scope',
        );
      }
    }
  }

  private async loadTarget(actor: JwtUserPayload, id: number): Promise<User> {
    const scoped = resolveEffectiveBranchScope(actor, undefined);
    const user = await this.userRepo.findOne({ where: { id } });
    if (!user) throw new NotFoundException('User not found');

    this.assertNotBranchAdminOnSuperTarget(actor, user.role);

    if (scoped !== undefined && user.branchId !== scoped) {
      throw new ForbiddenException('User outside your branch scope');
    }
    return user;
  }

  async findActiveById(id: number): Promise<User | null> {
    const user = await this.userRepo.findOne({
      where: { id },
      relations: [],
    });
    if (!user || !user.isActive) return null;
    return user;
  }

  async findByEmailWithPassword(email: string): Promise<User | null> {
    return this.userRepo.findOne({
      where: { email: email.trim().toLowerCase() },
    });
  }

  async save(user: Partial<User>): Promise<User> {
    return this.userRepo.save(user as User);
  }

  async setRefreshHash(userId: number, hash: string | null): Promise<void> {
    await this.userRepo.update(userId, { hashedRefreshToken: hash });
  }

  async ensureExists(userId: number): Promise<User> {
    const u = await this.userRepo.findOne({ where: { id: userId } });
    if (!u) throw new NotFoundException('User not found');
    return u;
  }

  sanitize(user: User): Omit<User, 'password' | 'hashedRefreshToken'> {
    const { password, hashedRefreshToken, ...safe } = user;
    return safe;
  }

  async list(actor: JwtUserPayload, query: ListUsersQueryDto) {
    const scoped = resolveEffectiveBranchScope(actor, query.branchId);
    const qb = this.userRepo
      .createQueryBuilder('user')
      .select([
        'user.id',
        'user.fullName',
        'user.email',
        'user.role',
        'user.isActive',
        'user.branchId',
        'user.roleId',
        'user.createdAt',
        'user.updatedAt',
      ]);

    if (scoped !== undefined) {
      qb.andWhere('user.branchId = :bid', { bid: scoped });
    }

    if (query.search?.trim()) {
      const s = `%${query.search.trim()}%`;
      qb.andWhere('(user.email LIKE :s OR user.fullName LIKE :s)', { s });
    }

    if (query.isActive !== undefined) {
      qb.andWhere('user.isActive = :ia', { ia: query.isActive });
    }

    const page = query.page ?? 1;
    const limit = Math.min(query.limit ?? 10, 100);
    qb.orderBy('user.fullName', 'ASC')
      .skip((page - 1) * limit)
      .take(limit);

    const [rows, total] = await qb.getManyAndCount();
    return { data: rows, total, page, limit };
  }

  async findOneSafe(actor: JwtUserPayload, id: number) {
    const user = await this.loadTarget(actor, id);
    return this.sanitize(user);
  }

  async create(actor: JwtUserPayload, dto: CreateUserDto) {
    const email = dto.email.trim().toLowerCase();
    const exists = await this.userRepo.findOne({ where: { email } });
    if (exists) throw new ConflictException('Email already registered');

    let branchId = dto.branchId ?? null;
    if (actor.role !== Role.SUPER_ADMIN) {
      if (!actor.branchId) {
        throw new ForbiddenException('Branch administrators must belong to a branch');
      }
      branchId = actor.branchId;
    }

    let roleEnum: Role;
    let roleEntity: RoleEntity | null = null;

    if (dto.roleId != null) {
      roleEntity = await this.rolesService.findOne(dto.roleId);
      await this.assertAssignableRoleEntity(actor, roleEntity, branchId);
      if (roleEntity.isSystem) {
        roleEnum =
          LEGACY_BY_BUILTIN_ROLE_NAME[roleEntity.name] ?? Role.STAFF;
      } else {
        roleEnum = Role.STAFF;
      }
    } else if (dto.role != null) {
      roleEnum = dto.role;
      if (roleEnum === Role.SUPER_ADMIN && actor.role !== Role.SUPER_ADMIN) {
        throw new ForbiddenException('Cannot create super administrator accounts');
      }
    } else {
      throw new ConflictException('Provide roleId or role for new users');
    }

    const hashed = await bcrypt.hash(dto.password, 10);

    let saved = await this.userRepo.save(
      this.userRepo.create({
        fullName: dto.fullName.trim(),
        email,
        password: hashed,
        role: roleEnum,
        branchId,
        isActive: true,
        hashedRefreshToken: null,
      }),
    );

    if (dto.roleId != null) {
      saved = await this.rolesService.assignRoleToUser(saved.id, dto.roleId);
    } else {
      const rid = await this.rolesService.getBuiltInRoleId(roleEnum);
      if (rid !== null) {
        saved = await this.rolesService.assignRoleToUser(saved.id, rid);
      }
    }

    return this.sanitize(saved);
  }

  async update(actor: JwtUserPayload, id: number, dto: UpdateUserDto) {
    const user = await this.loadTarget(actor, id);
    let nextBranch = user.branchId;
    let pwdChanged = false;

    if (dto.branchId !== undefined) {
      if (actor.role !== Role.SUPER_ADMIN) {
        throw new ForbiddenException('Only super administrators may reassign branch');
      }
      nextBranch = dto.branchId;
    }

    if (dto.isActive === false) {
      if (user.role === Role.SUPER_ADMIN) {
        if (actor.role !== Role.SUPER_ADMIN || user.id === actor.sub) {
          throw new ForbiddenException(
            'Cannot deactivate this super administrator account',
          );
        }
      }
    }

    if (dto.fullName !== undefined) user.fullName = dto.fullName.trim();
    if (dto.email !== undefined) {
      const email = dto.email.trim().toLowerCase();
      if (email !== user.email) {
        const clash = await this.userRepo.findOne({ where: { email } });
        if (clash && clash.id !== user.id) {
          throw new ConflictException('Email already registered');
        }
        user.email = email;
      }
    }
    if (dto.password !== undefined) {
      user.password = await bcrypt.hash(dto.password, 10);
      pwdChanged = true;
    }
    if (dto.branchId !== undefined) user.branchId = nextBranch;
    if (dto.isActive !== undefined) user.isActive = dto.isActive;

    await this.userRepo.save(user);

    if (dto.roleId !== undefined) {
      const roleEntity = await this.rolesService.findOne(dto.roleId);
      await this.assertAssignableRoleEntity(
        actor,
        roleEntity,
        user.branchId ?? null,
      );
      Object.assign(user, await this.rolesService.assignRoleToUser(user.id, dto.roleId));
    } else if (dto.role !== undefined) {
      if (
        dto.role === Role.SUPER_ADMIN &&
        actor.role !== Role.SUPER_ADMIN
      ) {
        throw new ForbiddenException('Cannot assign super administrator role');
      }
      user.role = dto.role;
      await this.userRepo.save(user);
      const rid = await this.rolesService.getBuiltInRoleId(dto.role);
      if (rid !== null)
        Object.assign(user, await this.rolesService.assignRoleToUser(user.id, rid));
    }

    if (pwdChanged || dto.isActive === false) {
      await this.setRefreshHash(user.id, null);
    }

    const fresh = await this.userRepo.findOne({ where: { id } });
    if (!fresh) throw new NotFoundException('User not found');
    return this.sanitize(fresh);
  }

  async remove(actor: JwtUserPayload, id: number) {
    const user = await this.loadTarget(actor, id);
    if (user.role === Role.SUPER_ADMIN) {
      if (actor.role !== Role.SUPER_ADMIN || user.id === actor.sub) {
        throw new ForbiddenException(
          'Cannot deactivate this super administrator account',
        );
      }
    }
    user.isActive = false;
    await this.userRepo.save(user);
    await this.setRefreshHash(user.id, null);
    return this.sanitize(user);
  }
}
