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
import { PropertyUnitSlotsService } from './property-unit-slots.service';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtUserPayload } from '../../common/interfaces/jwt-user.interface';
import { Permission, Role } from '../../common/enums';
import { CreatePropertyUnitSlotDto } from './dto/create-property-unit-slot.dto';
import { BulkPropertyUnitSlotsDto } from './dto/bulk-property-unit-slots.dto';
import { UpdatePropertyUnitSlotDto } from './dto/update-property-unit-slot.dto';

const UNITS_READERS: Role[] = [
  Role.SUPER_ADMIN,
  Role.BRANCH_ADMIN,
  Role.ACCOUNTANT,
  Role.PROPERTY_MANAGER,
  Role.STAFF,
];

@Controller('properties')
@UseGuards(RolesGuard, PermissionsGuard)
export class PropertyUnitSlotsController {
  constructor(private readonly slots: PropertyUnitSlotsService) {}

  @Roles(...UNITS_READERS)
  @RequirePermission(Permission.UNITS_READ)
  @Get(':propertyId/unit-slots')
  list(
    @CurrentUser() user: JwtUserPayload,
    @Param('propertyId', ParseIntPipe) propertyId: number,
  ) {
    return this.slots.list(user, propertyId);
  }

  @Roles(Role.SUPER_ADMIN, Role.BRANCH_ADMIN, Role.PROPERTY_MANAGER)
  @RequirePermission(Permission.UNITS_WRITE)
  @Post(':propertyId/unit-slots')
  create(
    @CurrentUser() user: JwtUserPayload,
    @Param('propertyId', ParseIntPipe) propertyId: number,
    @Body() dto: CreatePropertyUnitSlotDto,
  ) {
    return this.slots.create(user, propertyId, dto);
  }

  @Roles(Role.SUPER_ADMIN, Role.BRANCH_ADMIN, Role.PROPERTY_MANAGER)
  @RequirePermission(Permission.UNITS_WRITE)
  @Post(':propertyId/unit-slots/bulk')
  bulk(
    @CurrentUser() user: JwtUserPayload,
    @Param('propertyId', ParseIntPipe) propertyId: number,
    @Body() dto: BulkPropertyUnitSlotsDto,
  ) {
    return this.slots.bulkCreate(user, propertyId, dto.labels);
  }

  @Roles(Role.SUPER_ADMIN, Role.BRANCH_ADMIN, Role.PROPERTY_MANAGER)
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

  @Roles(Role.SUPER_ADMIN, Role.BRANCH_ADMIN, Role.PROPERTY_MANAGER)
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
