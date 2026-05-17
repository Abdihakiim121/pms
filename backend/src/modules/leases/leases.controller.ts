import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { LeasesService } from './leases.service';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtUserPayload } from '../../common/interfaces/jwt-user.interface';
import { Permission, Role } from '../../common/enums';
import { ListLeasesQueryDto } from './dto/list-leases-query.dto';
import { CreateLeaseDto } from './dto/create-lease.dto';

@Controller('leases')
@UseGuards(RolesGuard, PermissionsGuard)
export class LeasesController {
  constructor(private readonly leasesService: LeasesService) {}

  @Roles(
    Role.SUPER_ADMIN,
    Role.BRANCH_ADMIN,
    Role.ACCOUNTANT,
    Role.PROPERTY_MANAGER,
    Role.STAFF,
  )
  @RequirePermission(Permission.LEASES_READ)
  @Get()
  list(
    @CurrentUser() user: JwtUserPayload,
    @Query() query: ListLeasesQueryDto,
  ) {
    return this.leasesService.list(user, query);
  }

  @Roles(Role.SUPER_ADMIN, Role.BRANCH_ADMIN, Role.PROPERTY_MANAGER)
  @RequirePermission(Permission.LEASES_WRITE)
  @Post()
  create(@CurrentUser() user: JwtUserPayload, @Body() dto: CreateLeaseDto) {
    return this.leasesService.create(user, dto);
  }

  @Roles(
    Role.SUPER_ADMIN,
    Role.BRANCH_ADMIN,
    Role.ACCOUNTANT,
    Role.PROPERTY_MANAGER,
    Role.STAFF,
  )
  @RequirePermission(Permission.LEASES_READ)
  @Get(':id/schedules')
  schedules(
    @CurrentUser() user: JwtUserPayload,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.leasesService.schedules(user, id);
  }

  @Roles(
    Role.SUPER_ADMIN,
    Role.BRANCH_ADMIN,
    Role.ACCOUNTANT,
    Role.PROPERTY_MANAGER,
    Role.STAFF,
  )
  @RequirePermission(Permission.LEASES_READ)
  @Get(':id')
  findOne(
    @CurrentUser() user: JwtUserPayload,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.leasesService.findOne(user, id);
  }

  @Roles(Role.SUPER_ADMIN, Role.BRANCH_ADMIN, Role.PROPERTY_MANAGER)
  @RequirePermission(Permission.LEASES_WRITE)
  @Patch(':id/terminate')
  terminate(
    @CurrentUser() user: JwtUserPayload,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.leasesService.terminate(user, id);
  }
}
