import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, IsNull, Repository } from 'typeorm';
import { Role as RoleEntity } from './entities/role.entity';
import { RolePermission } from './entities/role-permission.entity';
import { User } from '../users/entities/user.entity';
import { Permission, Role as RoleEnum } from '../../common/enums';
import { ROLE_PERMISSIONS } from '../../common/constants/role-permissions.constant';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';

/** Built-in roles map: enum name (uppercase) → permissions. */
const BUILT_IN_ROLE_NAMES: Record<RoleEnum, string> = {
  [RoleEnum.SUPER_ADMIN]: 'SUPER_ADMIN',
  [RoleEnum.BRANCH_ADMIN]: 'BRANCH_ADMIN',
  [RoleEnum.ACCOUNTANT]: 'ACCOUNTANT',
  [RoleEnum.PROPERTY_MANAGER]: 'PROPERTY_MANAGER',
  [RoleEnum.STAFF]: 'STAFF',
};

@Injectable()
export class RolesService {
  constructor(
    @InjectRepository(RoleEntity)
    private readonly rolesRepo: Repository<RoleEntity>,
    @InjectRepository(RolePermission)
    private readonly rolePermRepo: Repository<RolePermission>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly dataSource: DataSource,
  ) {}

  // ---------------------------------------------------------------------------
  // Bootstrap: seed built-in roles + backfill users.roleId from the legacy enum.
  // Idempotent. Runs on module init.
  // ---------------------------------------------------------------------------
  async ensureBuiltInRoles(): Promise<void> {
    for (const roleEnum of Object.values(RoleEnum)) {
      const name = BUILT_IN_ROLE_NAMES[roleEnum];
      let role = await this.rolesRepo.findOne({
        where: { name, isSystem: true },
      });

      if (!role) {
        role = await this.rolesRepo.save(
          this.rolesRepo.create({
            name,
            description: `Built-in ${name} role`,
            isSystem: true,
            branchId: null,
          }),
        );
      }

      const desired = ROLE_PERMISSIONS[roleEnum] ?? [];
      const existing = await this.rolePermRepo.find({
        where: { roleId: role.id },
      });
      const existingKeys = new Set(existing.map((p) => p.permissionKey));
      const desiredSet = new Set<string>(desired);

      const toAdd = desired
        .filter((p) => !existingKeys.has(p))
        .map((p) =>
          this.rolePermRepo.create({ roleId: role!.id, permissionKey: p }),
        );

      if (toAdd.length) await this.rolePermRepo.save(toAdd);

      // For SUPER_ADMIN we never remove perms (always [*]); for others we
      // leave existing rows alone so admin tweaks survive restarts.
      void desiredSet;
    }

    await this.backfillUserRoleIds();
  }

  /** Map legacy `users.role` enum onto `users.roleId` where empty. */
  private async backfillUserRoleIds(): Promise<void> {
    const users = await this.userRepo.find({
      where: { roleId: IsNull() },
    });
    if (!users.length) return;

    const builtIns = await this.rolesRepo.find({ where: { isSystem: true } });
    const byName = new Map(builtIns.map((r) => [r.name, r]));

    for (const u of users) {
      const target = byName.get(BUILT_IN_ROLE_NAMES[u.role]);
      if (target) {
        u.roleId = target.id;
        await this.userRepo.save(u);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Permission resolution used at login.
  // ---------------------------------------------------------------------------
  async resolvePermissionsForUser(user: User): Promise<Permission[]> {
    // Hard rule: SUPER_ADMIN always wildcard, regardless of DB state.
    if (user.role === RoleEnum.SUPER_ADMIN) {
      return [Permission.WILDCARD];
    }

    if (user.roleId) {
      const rows = await this.rolePermRepo.find({
        where: { roleId: user.roleId },
      });
      return rows.map((r) => r.permissionKey as Permission);
    }

    // Legacy fallback: user hasn't been migrated to a DB role yet.
    return ROLE_PERMISSIONS[user.role] ?? [];
  }

  // ---------------------------------------------------------------------------
  // CRUD
  // ---------------------------------------------------------------------------
  async list(branchId?: number): Promise<RoleEntity[]> {
    const where = branchId
      ? [{ branchId }, { branchId: IsNull(), isSystem: true }]
      : undefined;
    return this.rolesRepo.find({
      where,
      order: { isSystem: 'DESC', name: 'ASC' },
    });
  }

  async findOne(id: number): Promise<RoleEntity> {
    const role = await this.rolesRepo.findOne({ where: { id } });
    if (!role) throw new NotFoundException('Role not found');
    return role;
  }

  async create(dto: CreateRoleDto): Promise<RoleEntity> {
    const existing = await this.rolesRepo.findOne({
      where: { name: dto.name.trim() },
    });
    if (existing) throw new ConflictException('Role name already exists');

    return this.dataSource.transaction(async (m) => {
      const repo = m.getRepository(RoleEntity);
      const permRepo = m.getRepository(RolePermission);

      const saved = await repo.save(
        repo.create({
          name: dto.name.trim(),
          description: dto.description ?? null,
          branchId: dto.branchId ?? null,
          isSystem: false,
        }),
      );

      if (dto.permissions?.length) {
        await permRepo.save(
          dto.permissions.map((p) =>
            permRepo.create({ roleId: saved.id, permissionKey: p }),
          ),
        );
      }
      return saved;
    });
  }

  async update(id: number, dto: UpdateRoleDto): Promise<RoleEntity> {
    const role = await this.findOne(id);
    if (role.isSystem && (dto.name || dto.branchId !== undefined)) {
      throw new ForbiddenException(
        'Built-in roles cannot be renamed or rescoped',
      );
    }

    if (dto.name && dto.name.trim() !== role.name) {
      const clash = await this.rolesRepo.findOne({
        where: { name: dto.name.trim() },
      });
      if (clash && clash.id !== role.id) {
        throw new ConflictException('Role name already exists');
      }
      role.name = dto.name.trim();
    }
    if (dto.description !== undefined) role.description = dto.description;
    if (dto.branchId !== undefined && !role.isSystem) {
      role.branchId = dto.branchId ?? null;
    }
    await this.rolesRepo.save(role);

    if (dto.permissions) {
      await this.replacePermissions(role.id, dto.permissions);
    }

    return this.findOne(role.id);
  }

  async remove(id: number): Promise<{ id: number }> {
    const role = await this.findOne(id);
    if (role.isSystem) {
      throw new ForbiddenException('Built-in roles cannot be deleted');
    }
    const assigned = await this.userRepo.count({ where: { roleId: id } });
    if (assigned > 0) {
      throw new BadRequestException(
        `Cannot delete role: ${assigned} user(s) are still assigned to it`,
      );
    }
    await this.rolesRepo.delete(id);
    return { id };
  }

  // ---------------------------------------------------------------------------
  // Permission assignment
  // ---------------------------------------------------------------------------
  async getPermissions(id: number): Promise<Permission[]> {
    await this.findOne(id);
    const rows = await this.rolePermRepo.find({ where: { roleId: id } });
    return rows.map((r) => r.permissionKey as Permission);
  }

  async replacePermissions(
    id: number,
    permissions: Permission[],
  ): Promise<Permission[]> {
    const role = await this.findOne(id);

    // Guard SUPER_ADMIN: must keep WILDCARD and nothing else useful.
    if (role.isSystem && role.name === 'SUPER_ADMIN') {
      throw new ForbiddenException(
        'Cannot modify permissions of the SUPER_ADMIN role',
      );
    }

    return this.dataSource.transaction(async (m) => {
      const permRepo = m.getRepository(RolePermission);
      await permRepo.delete({ roleId: id });
      if (permissions.length) {
        await permRepo.save(
          permissions.map((p) =>
            permRepo.create({ roleId: id, permissionKey: p }),
          ),
        );
      }
      const rows = await permRepo.find({ where: { roleId: id } });
      return rows.map((r) => r.permissionKey as Permission);
    });
  }

  // ---------------------------------------------------------------------------
  // Assign role to user.
  // ---------------------------------------------------------------------------
  /** DB id for a built-in row named like the legacy enum (`BRANCH_ADMIN`, …). */
  async getBuiltInRoleId(role: RoleEnum): Promise<number | null> {
    const name = BUILT_IN_ROLE_NAMES[role];
    const r = await this.rolesRepo.findOne({
      where: { name, isSystem: true },
    });
    return r?.id ?? null;
  }

  async assignRoleToUser(userId: number, roleId: number): Promise<User> {
    const user = await this.userRepo.findOne({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    const role = await this.findOne(roleId);

    // Preserve the legacy enum column for built-ins so existing branch-scope
    // logic keeps working. Custom roles are stored only via roleId.
    if (role.isSystem) {
      const matching = (Object.entries(BUILT_IN_ROLE_NAMES) as [
        RoleEnum,
        string,
      ][]).find(([, name]) => name === role.name);
      if (matching) user.role = matching[0];
    }
    user.roleId = role.id;
    await this.userRepo.save(user);
    return user;
  }

  // ---------------------------------------------------------------------------
  // Permission catalogue (for admin UI).
  // ---------------------------------------------------------------------------
  catalogue(): { key: Permission; label: string }[] {
    return (Object.values(Permission) as Permission[]).map((key) => ({
      key,
      label: key,
    }));
  }
}
