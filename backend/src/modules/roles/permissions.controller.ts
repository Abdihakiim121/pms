import { Controller, Get } from '@nestjs/common';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { Permission } from '../../common/enums';
import { RolesService } from './roles.service';

/** Catalogue of all available permissions for the admin UI. */
@Controller('permissions')
@RequirePermission(Permission.ROLES_MANAGE)
export class PermissionsController {
  constructor(private readonly rolesService: RolesService) {}

  @Get()
  list() {
    return this.rolesService.catalogue();
  }
}
