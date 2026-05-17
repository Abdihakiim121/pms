import { IsEnum, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { LeaseStatus } from '../../../common/enums';
import { IsOptionalResourceId } from '../../../common/decorators/is-resource-id.decorator';

export class ListLeasesQueryDto extends PaginationQueryDto {
  @IsOptionalResourceId()
  branchId?: number;

  @IsOptional()
  @IsEnum(LeaseStatus)
  status?: LeaseStatus;
}
