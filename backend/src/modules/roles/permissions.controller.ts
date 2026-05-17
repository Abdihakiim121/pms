import { Controller, Get, UseGuards } from '@nestjs/common';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { Permission, Role } from '../../common/enums';
import { RolesService } from './roles.service';

/** Lightweight catalogue endpoint for the admin UI. */
@Controller('permissions')
@UseGuards(RolesGuard, PermissionsGuard)
@Roles(Role.SUPER_ADMIN, Role.BRANCH_ADMIN)
@RequirePermission(Permission.ROLES_MANAGE)
export class PermissionsController {
  constructor(private readonly rolesService: RolesService) {}

  @Get()
  list() {
    return this.rolesService.catalogue();
  }
}
