import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { LeasesService } from './leases.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtUserPayload } from '../../common/interfaces/jwt-user.interface';
import { Permission } from '../../common/enums';
import { ListLeasesQueryDto } from './dto/list-leases-query.dto';
import { CreateLeaseDto } from './dto/create-lease.dto';

@Controller('leases')
export class LeasesController {
  constructor(private readonly leasesService: LeasesService) {}

  @RequirePermission(Permission.LEASES_READ)
  @Get()
  list(
    @CurrentUser() user: JwtUserPayload,
    @Query() query: ListLeasesQueryDto,
  ) {
    return this.leasesService.list(user, query);
  }

  @RequirePermission(Permission.LEASES_WRITE)
  @Post()
  create(@CurrentUser() user: JwtUserPayload, @Body() dto: CreateLeaseDto) {
    return this.leasesService.create(user, dto);
  }

  @RequirePermission(Permission.LEASES_READ)
  @Get(':id/schedules')
  schedules(
    @CurrentUser() user: JwtUserPayload,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.leasesService.schedules(user, id);
  }

  @RequirePermission(Permission.LEASES_READ)
  @Get(':id')
  findOne(
    @CurrentUser() user: JwtUserPayload,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.leasesService.findOne(user, id);
  }

  @RequirePermission(Permission.LEASES_WRITE)
  @Patch(':id/terminate')
  terminate(
    @CurrentUser() user: JwtUserPayload,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.leasesService.terminate(user, id);
  }
}
