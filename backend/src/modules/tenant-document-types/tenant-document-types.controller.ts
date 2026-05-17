import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { TenantDocumentTypesService } from './tenant-document-types.service';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { Permission, Role } from '../../common/enums';
import { CreateTenantDocumentTypeDto } from './dto/create-tenant-document-type.dto';
import { UpdateTenantDocumentTypeDto } from './dto/update-tenant-document-type.dto';

@Controller('tenant-document-types')
@UseGuards(RolesGuard, PermissionsGuard)
export class TenantDocumentTypesController {
  constructor(private readonly svc: TenantDocumentTypesService) {}

  @Roles(Role.SUPER_ADMIN, Role.BRANCH_ADMIN)
  @RequirePermission(Permission.ROLES_MANAGE)
  @Get()
  list() {
    return this.svc.listAll();
  }

  @Roles(Role.SUPER_ADMIN, Role.BRANCH_ADMIN)
  @RequirePermission(Permission.ROLES_MANAGE)
  @Post()
  create(@Body() dto: CreateTenantDocumentTypeDto) {
    return this.svc.create(dto);
  }

  @Roles(Role.SUPER_ADMIN, Role.BRANCH_ADMIN)
  @RequirePermission(Permission.ROLES_MANAGE)
  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTenantDocumentTypeDto,
  ) {
    return this.svc.update(id, dto);
  }

  @Roles(Role.SUPER_ADMIN, Role.BRANCH_ADMIN)
  @RequirePermission(Permission.ROLES_MANAGE)
  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.svc.remove(id);
  }
}
