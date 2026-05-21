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
} from '@nestjs/common';
import { MaintenanceService } from './maintenance.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtUserPayload } from '../../common/interfaces/jwt-user.interface';
import { Permission } from '../../common/enums';
import { ListMaintenanceQueryDto } from './dto/list-maintenance-query.dto';
import { CreateMaintenanceDto } from './dto/create-maintenance.dto';
import { UpdateMaintenanceDto } from './dto/update-maintenance.dto';

@Controller('maintenance')
export class MaintenanceController {
  constructor(private readonly maintenanceService: MaintenanceService) {}

  @RequirePermission(Permission.MAINTENANCE_READ)
  @Get()
  list(
    @CurrentUser() user: JwtUserPayload,
    @Query() query: ListMaintenanceQueryDto,
  ) {
    return this.maintenanceService.list(user, query);
  }

  @RequirePermission(Permission.MAINTENANCE_WRITE)
  @Post()
  create(
    @CurrentUser() user: JwtUserPayload,
    @Body() dto: CreateMaintenanceDto,
  ) {
    return this.maintenanceService.create(user, dto);
  }

  @RequirePermission(Permission.MAINTENANCE_WRITE)
  @Patch(':id')
  update(
    @CurrentUser() user: JwtUserPayload,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateMaintenanceDto,
  ) {
    return this.maintenanceService.update(user, id, dto);
  }

  @RequirePermission(Permission.MAINTENANCE_WRITE)
  @Delete(':id')
  remove(
    @CurrentUser() user: JwtUserPayload,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.maintenanceService.remove(user, id);
  }
}
