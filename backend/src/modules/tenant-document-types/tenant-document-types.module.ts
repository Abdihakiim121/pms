import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TenantDocumentType } from '../tenants/entities/tenant-document-type.entity';
import { TenantDocument } from '../tenants/entities/tenant-document.entity';
import { TenantDocumentTypesController } from './tenant-document-types.controller';
import { TenantDocumentTypesService } from './tenant-document-types.service';

@Module({
  imports: [TypeOrmModule.forFeature([TenantDocumentType, TenantDocument])],
  controllers: [TenantDocumentTypesController],
  providers: [TenantDocumentTypesService],
})
export class TenantDocumentTypesModule {}
