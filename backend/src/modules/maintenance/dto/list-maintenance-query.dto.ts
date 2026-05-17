import { IsEnum, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { MaintenanceStatus } from '../../../common/enums';
import { IsOptionalResourceId } from '../../../common/decorators/is-resource-id.decorator';

export class ListMaintenanceQueryDto extends PaginationQueryDto {
  @IsOptionalResourceId()
  branchId?: number;

  @IsOptional()
  @IsEnum(MaintenanceStatus)
  status?: MaintenanceStatus;
}
