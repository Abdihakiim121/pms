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
import { UnitsService } from './units.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtUserPayload } from '../../common/interfaces/jwt-user.interface';
import { Permission } from '../../common/enums';
import { ListUnitsQueryDto } from './dto/list-units-query.dto';
import { CreateUnitDto } from './dto/create-unit.dto';
import { UpdateUnitDto } from './dto/update-unit.dto';

@Controller('units')
export class UnitsController {
  constructor(private readonly unitsService: UnitsService) {}

  @RequirePermission(Permission.UNITS_READ)
  @Get()
  list(@CurrentUser() user: JwtUserPayload, @Query() query: ListUnitsQueryDto) {
    return this.unitsService.list(user, query);
  }

  @RequirePermission(Permission.UNITS_READ)
  @Get(':id')
  findOne(
    @CurrentUser() user: JwtUserPayload,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.unitsService.findOne(user, id);
  }

  @RequirePermission(Permission.UNITS_WRITE)
  @Post()
  create(@CurrentUser() user: JwtUserPayload, @Body() dto: CreateUnitDto) {
    return this.unitsService.create(user, dto);
  }

  @RequirePermission(Permission.UNITS_WRITE)
  @Patch(':id')
  update(
    @CurrentUser() user: JwtUserPayload,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUnitDto,
  ) {
    return this.unitsService.update(user, id, dto);
  }

  @RequirePermission(Permission.UNITS_WRITE)
  @Delete(':id')
  remove(
    @CurrentUser() user: JwtUserPayload,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.unitsService.remove(user, id);
  }
}
