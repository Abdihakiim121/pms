import { IsEnum, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { UnitStatus } from '../../../common/enums';
import { IsOptionalResourceId } from '../../../common/decorators/is-resource-id.decorator';

export class ListUnitsQueryDto extends PaginationQueryDto {
  @IsOptionalResourceId()
  branchId?: number;

  @IsOptionalResourceId()
  propertyId?: number;

  @IsOptional()
  @IsEnum(UnitStatus)
  status?: UnitStatus;
}
