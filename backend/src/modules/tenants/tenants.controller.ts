import { memoryStorage } from 'multer';
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { TenantsService } from './tenants.service';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtUserPayload } from '../../common/interfaces/jwt-user.interface';
import { Permission } from '../../common/enums';
import { ListTenantsQueryDto } from './dto/list-tenants-query.dto';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';

@Controller('tenants')
export class TenantsController {
  constructor(private readonly tenantsService: TenantsService) {}

  @RequirePermission(Permission.TENANTS_READ)
  @Get()
  list(
    @CurrentUser() user: JwtUserPayload,
    @Query() query: ListTenantsQueryDto,
  ) {
    return this.tenantsService.list(user, query);
  }

  /** Must stay above @Get(':id') so `document-types` is not parsed as an id. */
  @RequirePermission(Permission.TENANTS_READ)
  @Get('document-types')
  listDocumentTypes() {
    return this.tenantsService.listDocumentTypes();
  }

  @RequirePermission(Permission.TENANTS_READ)
  @Get(':id/documents')
  listDocuments(
    @CurrentUser() user: JwtUserPayload,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.tenantsService.listTenantDocuments(user, id);
  }

  @RequirePermission(Permission.TENANTS_READ)
  @Get(':id')
  findOne(
    @CurrentUser() user: JwtUserPayload,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.tenantsService.findOne(user, id);
  }

  @RequirePermission(Permission.TENANTS_WRITE)
  @Post()
  create(@CurrentUser() user: JwtUserPayload, @Body() dto: CreateTenantDto) {
    return this.tenantsService.create(user, dto);
  }

  @RequirePermission(Permission.TENANTS_WRITE)
  @Patch(':id')
  update(
    @CurrentUser() user: JwtUserPayload,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTenantDto,
  ) {
    return this.tenantsService.update(user, id, dto);
  }

  @RequirePermission(Permission.TENANTS_WRITE)
  @Delete(':id')
  remove(
    @CurrentUser() user: JwtUserPayload,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.tenantsService.remove(user, id);
  }

  @RequirePermission(Permission.TENANTS_WRITE)
  @Post(':id/documents')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  uploadDocument(
    @CurrentUser() user: JwtUserPayload,
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body('documentTypeId') documentTypeIdRaw?: string,
    @Body('notes') notes?: string,
  ) {
    if (!file) throw new BadRequestException('file is required');
    const documentTypeId = Number(documentTypeIdRaw);
    if (!Number.isInteger(documentTypeId) || documentTypeId < 1) {
      throw new BadRequestException('documentTypeId must be a positive integer');
    }
    return this.tenantsService.addDocument(user, id, file, documentTypeId, notes);
  }

  @RequirePermission(Permission.TENANTS_WRITE)
  @Delete(':id/documents/:documentId')
  removeDocument(
    @CurrentUser() user: JwtUserPayload,
    @Param('id', ParseIntPipe) tenantId: number,
    @Param('documentId', ParseIntPipe) documentId: number,
  ) {
    return this.tenantsService.removeDocument(user, tenantId, documentId);
  }
}
