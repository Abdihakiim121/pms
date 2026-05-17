import {
  Controller,
  Get,
  ParseIntPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtUserPayload } from '../../common/interfaces/jwt-user.interface';
import { ReportsService } from './reports.service';
import { Permission, Role } from '../../common/enums';

@Controller('reports')
@UseGuards(RolesGuard, PermissionsGuard)
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Roles(
    Role.SUPER_ADMIN,
    Role.BRANCH_ADMIN,
    Role.ACCOUNTANT,
    Role.PROPERTY_MANAGER,
    Role.STAFF,
  )
  @RequirePermission(Permission.REPORTS_READ)
  @Get('dashboard')
  dashboard(
    @CurrentUser() user: JwtUserPayload,
    @Query('branchId', new ParseIntPipe({ optional: true })) branchId?: number,
  ) {
    return this.reports.dashboard(user, branchId);
  }

  @Roles(
    Role.SUPER_ADMIN,
    Role.BRANCH_ADMIN,
    Role.ACCOUNTANT,
    Role.PROPERTY_MANAGER,
    Role.STAFF,
  )
  @RequirePermission(Permission.REPORTS_READ)
  @Get('revenue')
  revenue(
    @CurrentUser() user: JwtUserPayload,
    @Query('branchId', new ParseIntPipe({ optional: true })) branchId?: number,
    @Query('year') year?: string,
  ) {
    return this.reports.revenue(user, branchId, year);
  }

  @Roles(
    Role.SUPER_ADMIN,
    Role.BRANCH_ADMIN,
    Role.ACCOUNTANT,
    Role.PROPERTY_MANAGER,
    Role.STAFF,
  )
  @RequirePermission(Permission.REPORTS_READ)
  @Get('occupancy')
  occupancy(
    @CurrentUser() user: JwtUserPayload,
    @Query('branchId', new ParseIntPipe({ optional: true })) branchId?: number,
    @Query('propertyId', new ParseIntPipe({ optional: true }))
    propertyId?: number,
  ) {
    return this.reports.occupancy(user, branchId, propertyId);
  }

  @Roles(
    Role.SUPER_ADMIN,
    Role.BRANCH_ADMIN,
    Role.ACCOUNTANT,
    Role.PROPERTY_MANAGER,
    Role.STAFF,
  )
  @RequirePermission(Permission.REPORTS_READ)
  @Get('overdue')
  overdue(
    @CurrentUser() user: JwtUserPayload,
    @Query('branchId', new ParseIntPipe({ optional: true })) branchId?: number,
  ) {
    return this.reports.overdue(user, branchId);
  }

  @Roles(
    Role.SUPER_ADMIN,
    Role.BRANCH_ADMIN,
    Role.ACCOUNTANT,
    Role.PROPERTY_MANAGER,
    Role.STAFF,
  )
  @RequirePermission(Permission.REPORTS_READ)
  @Get('history')
  history(
    @CurrentUser() user: JwtUserPayload,
    @Query('tenantId', new ParseIntPipe({ optional: true })) tenantId?: number,
  ) {
    return this.reports.paymentHistory(user, tenantId);
  }
}
