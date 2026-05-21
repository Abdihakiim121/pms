import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { PropertyUnitSlotsService } from './property-unit-slots.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtUserPayload } from '../../common/interfaces/jwt-user.interface';
import { Permission } from '../../common/enums';
import { CreatePropertyUnitSlotDto } from './dto/create-property-unit-slot.dto';
import { BulkPropertyUnitSlotsDto } from './dto/bulk-property-unit-slots.dto';
import { UpdatePropertyUnitSlotDto } from './dto/update-property-unit-slot.dto';

@Controller('properties')
export class PropertyUnitSlotsController {
  constructor(private readonly slots: PropertyUnitSlotsService) {}

  @RequirePermission(Permission.UNITS_READ)
  @Get(':propertyId/unit-slots')
  list(
    @CurrentUser() user: JwtUserPayload,
    @Param('propertyId', ParseIntPipe) propertyId: number,
  ) {
    return this.slots.list(user, propertyId);
  }

  @RequirePermission(Permission.UNITS_WRITE)
  @Post(':propertyId/unit-slots')
  create(
    @CurrentUser() user: JwtUserPayload,
    @Param('propertyId', ParseIntPipe) propertyId: number,
    @Body() dto: CreatePropertyUnitSlotDto,
  ) {
    return this.slots.create(user, propertyId, dto);
  }

  @RequirePermission(Permission.UNITS_WRITE)
  @Post(':propertyId/unit-slots/bulk')
  bulk(
    @CurrentUser() user: JwtUserPayload,
    @Param('propertyId', ParseIntPipe) propertyId: number,
    @Body() dto: BulkPropertyUnitSlotsDto,
  ) {
    return this.slots.bulkCreate(user, propertyId, dto.labels);
  }

  @RequirePermission(Permission.UNITS_WRITE)
  @Patch(':propertyId/unit-slots/:slotId')
  update(
    @CurrentUser() user: JwtUserPayload,
    @Param('propertyId', ParseIntPipe) propertyId: number,
    @Param('slotId', ParseIntPipe) slotId: number,
    @Body() dto: UpdatePropertyUnitSlotDto,
  ) {
    return this.slots.update(user, propertyId, slotId, dto);
  }

  @RequirePermission(Permission.UNITS_WRITE)
  @Delete(':propertyId/unit-slots/:slotId')
  remove(
    @CurrentUser() user: JwtUserPayload,
    @Param('propertyId', ParseIntPipe) propertyId: number,
    @Param('slotId', ParseIntPipe) slotId: number,
  ) {
    return this.slots.remove(user, propertyId, slotId);
  }
}
