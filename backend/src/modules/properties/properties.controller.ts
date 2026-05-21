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
import { PropertiesService } from './properties.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtUserPayload } from '../../common/interfaces/jwt-user.interface';
import { Permission } from '../../common/enums';
import { CreatePropertyDto } from './dto/create-property.dto';
import { UpdatePropertyDto } from './dto/update-property.dto';
import { ListPropertiesQueryDto } from './dto/list-properties-query.dto';

@Controller('properties')
export class PropertiesController {
  constructor(private readonly propertiesService: PropertiesService) {}

  @RequirePermission(Permission.PROPERTIES_READ)
  @Get()
  list(
    @CurrentUser() user: JwtUserPayload,
    @Query() query: ListPropertiesQueryDto,
  ) {
    return this.propertiesService.list(user, query);
  }

  @RequirePermission(Permission.PROPERTIES_READ)
  @Get(':id')
  findOne(
    @CurrentUser() user: JwtUserPayload,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.propertiesService.findOne(user, id);
  }

  @RequirePermission(Permission.PROPERTIES_WRITE)
  @Post()
  create(@CurrentUser() user: JwtUserPayload, @Body() dto: CreatePropertyDto) {
    return this.propertiesService.create(user, dto);
  }

  @RequirePermission(Permission.PROPERTIES_WRITE)
  @Patch(':id')
  update(
    @CurrentUser() user: JwtUserPayload,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdatePropertyDto,
  ) {
    return this.propertiesService.update(user, id, dto);
  }

  @RequirePermission(Permission.PROPERTIES_WRITE)
  @Delete(':id')
  remove(
    @CurrentUser() user: JwtUserPayload,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.propertiesService.remove(user, id);
  }
}
