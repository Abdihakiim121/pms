import { PartialType } from '@nestjs/mapped-types';
import { CreateTenantDocumentTypeDto } from './create-tenant-document-type.dto';

export class UpdateTenantDocumentTypeDto extends PartialType(
  CreateTenantDocumentTypeDto,
) {}
