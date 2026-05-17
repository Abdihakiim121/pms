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
import { PropertiesService } from './properties.service';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtUserPayload } from '../../common/interfaces/jwt-user.interface';
import { Permission, Role } from '../../common/enums';
import { CreatePropertyDto } from './dto/create-property.dto';
import { UpdatePropertyDto } from './dto/update-property.dto';
import { ListPropertiesQueryDto } from './dto/list-properties-query.dto';

@Controller('properties')
@UseGuards(RolesGuard, PermissionsGuard)
export class PropertiesController {
  constructor(private readonly propertiesService: PropertiesService) {}

  @Roles(
    Role.SUPER_ADMIN,
    Role.BRANCH_ADMIN,
    Role.ACCOUNTANT,
    Role.PROPERTY_MANAGER,
    Role.STAFF,
  )
  @RequirePermission(Permission.PROPERTIES_READ)
  @Get()
  list(
    @CurrentUser() user: JwtUserPayload,
    @Query() query: ListPropertiesQueryDto,
  ) {
    return this.propertiesService.list(user, query);
  }

  @Roles(
    Role.SUPER_ADMIN,
    Role.BRANCH_ADMIN,
    Role.ACCOUNTANT,
    Role.PROPERTY_MANAGER,
    Role.STAFF,
  )
  @RequirePermission(Permission.PROPERTIES_READ)
  @Get(':id')
  findOne(
    @CurrentUser() user: JwtUserPayload,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.propertiesService.findOne(user, id);
  }

  @Roles(Role.SUPER_ADMIN, Role.BRANCH_ADMIN, Role.PROPERTY_MANAGER)
  @RequirePermission(Permission.PROPERTIES_WRITE)
  @Post()
  create(@CurrentUser() user: JwtUserPayload, @Body() dto: CreatePropertyDto) {
    return this.propertiesService.create(user, dto);
  }

  @Roles(Role.SUPER_ADMIN, Role.BRANCH_ADMIN, Role.PROPERTY_MANAGER)
  @RequirePermission(Permission.PROPERTIES_WRITE)
  @Patch(':id')
  update(
    @CurrentUser() user: JwtUserPayload,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePropertyDto,
  ) {
    return this.propertiesService.update(user, id, dto);
  }

  @Roles(Role.SUPER_ADMIN, Role.BRANCH_ADMIN, Role.PROPERTY_MANAGER)
  @RequirePermission(Permission.PROPERTIES_WRITE)
  @Delete(':id')
  remove(
    @CurrentUser() user: JwtUserPayload,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.propertiesService.remove(user, id);
  }
}
