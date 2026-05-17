import { IsOptional, IsString } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { IsOptionalResourceId } from '../../../common/decorators/is-resource-id.decorator';

export class ListPropertiesQueryDto extends PaginationQueryDto {
  @IsOptionalResourceId()
  branchId?: number;

  @IsOptional()
  @IsString()
  search?: string;
}
