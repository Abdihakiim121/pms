import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Tenant } from './entities/tenant.entity';
import { TenantDocument } from './entities/tenant-document.entity';
import { TenantDocumentType } from './entities/tenant-document-type.entity';
import { Lease } from '../leases/entities/lease.entity';
import { TenantsController } from './tenants.controller';
import { TenantsService } from './tenants.service';
import { SettingsModule } from '../settings/settings.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Tenant, TenantDocument, TenantDocumentType, Lease]),
    SettingsModule,
  ],
  controllers: [TenantsController],
  providers: [TenantsService],
  exports: [TenantsService],
})
export class TenantsModule {}
