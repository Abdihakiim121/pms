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
import { TenantDocumentTypesService } from './tenant-document-types.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { Permission } from '../../common/enums';
import { CreateTenantDocumentTypeDto } from './dto/create-tenant-document-type.dto';
import { UpdateTenantDocumentTypeDto } from './dto/update-tenant-document-type.dto';

@Controller('tenant-document-types')
@RequirePermission(Permission.ROLES_MANAGE)
export class TenantDocumentTypesController {
  constructor(private readonly svc: TenantDocumentTypesService) {}

  @Get()
  list() {
    return this.svc.listAll();
  }

  @Post()
  create(@Body() dto: CreateTenantDocumentTypeDto) {
    return this.svc.create(dto);
  }

  @Patch(':id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTenantDocumentTypeDto,
  ) {
    return this.svc.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.svc.remove(id);
  }
}
