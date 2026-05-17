import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { MaintenanceService } from './maintenance.service';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtUserPayload } from '../../common/interfaces/jwt-user.interface';
import { Permission, Role } from '../../common/enums';
import { ListMaintenanceQueryDto } from './dto/list-maintenance-query.dto';
import { CreateMaintenanceDto } from './dto/create-maintenance.dto';
import { UpdateMaintenanceDto } from './dto/update-maintenance.dto';

@Controller('maintenance')
@UseGuards(RolesGuard, PermissionsGuard)
export class MaintenanceController {
  constructor(private readonly maintenanceService: MaintenanceService) {}

  @Roles(
    Role.SUPER_ADMIN,
    Role.BRANCH_ADMIN,
    Role.ACCOUNTANT,
    Role.PROPERTY_MANAGER,
    Role.STAFF,
  )
  @RequirePermission(Permission.MAINTENANCE_READ)
  @Get()
  list(
    @CurrentUser() user: JwtUserPayload,
    @Query() query: ListMaintenanceQueryDto,
  ) {
    return this.maintenanceService.list(user, query);
  }

  @Roles(Role.SUPER_ADMIN, Role.BRANCH_ADMIN, Role.PROPERTY_MANAGER)
  @RequirePermission(Permission.MAINTENANCE_WRITE)
  @Post()
  create(
    @CurrentUser() user: JwtUserPayload,
    @Body() dto: CreateMaintenanceDto,
  ) {
    return this.maintenanceService.create(user, dto);
  }

  @Roles(Role.SUPER_ADMIN, Role.BRANCH_ADMIN, Role.PROPERTY_MANAGER)
  @RequirePermission(Permission.MAINTENANCE_WRITE)
  @Patch(':id')
  update(
    @CurrentUser() user: JwtUserPayload,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateMaintenanceDto,
  ) {
    return this.maintenanceService.update(user, id, dto);
  }

  @Roles(Role.SUPER_ADMIN, Role.BRANCH_ADMIN, Role.PROPERTY_MANAGER)
  @RequirePermission(Permission.MAINTENANCE_WRITE)
  @Delete(':id')
  remove(
    @CurrentUser() user: JwtUserPayload,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.maintenanceService.remove(user, id);
  }
}
