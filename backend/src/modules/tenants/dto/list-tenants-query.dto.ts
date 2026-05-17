import { IsOptional, IsString } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { IsOptionalResourceId } from '../../../common/decorators/is-resource-id.decorator';

export class ListTenantsQueryDto extends PaginationQueryDto {
  @IsOptionalResourceId()
  branchId?: number;

  @IsOptional()
  @IsString()
  search?: string;
}
