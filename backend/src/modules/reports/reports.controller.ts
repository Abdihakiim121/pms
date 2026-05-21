import {
  Controller,
  Get,
  ParseIntPipe,
  Query,
} from '@nestjs/common';
import { ReportsService } from './reports.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtUserPayload } from '../../common/interfaces/jwt-user.interface';
import { Permission } from '../../common/enums';

@Controller('reports')
@RequirePermission(Permission.REPORTS_READ)
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('dashboard')
  dashboard(
    @CurrentUser() user: JwtUserPayload,
    @Query('branchId', new ParseIntPipe({ optional: true })) branchId?: number,
  ) {
    return this.reports.dashboard(user, branchId);
  }

  @Get('revenue')
  revenue(
    @CurrentUser() user: JwtUserPayload,
    @Query('branchId', new ParseIntPipe({ optional: true })) branchId?: number,
    @Query('year') year?: string,
  ) {
    return this.reports.revenue(user, branchId, year);
  }

  @Get('occupancy')
  occupancy(
    @CurrentUser() user: JwtUserPayload,
    @Query('branchId', new ParseIntPipe({ optional: true })) branchId?: number,
    @Query('propertyId', new ParseIntPipe({ optional: true }))
    propertyId?: number,
  ) {
    return this.reports.occupancy(user, branchId, propertyId);
  }

  @Get('overdue')
  overdue(
    @CurrentUser() user: JwtUserPayload,
    @Query('branchId', new ParseIntPipe({ optional: true })) branchId?: number,
  ) {
    return this.reports.overdue(user, branchId);
  }

  @Get('history')
  history(
    @CurrentUser() user: JwtUserPayload,
    @Query('tenantId', new ParseIntPipe({ optional: true })) tenantId?: number,
  ) {
    return this.reports.paymentHistory(user, tenantId);
  }
}
