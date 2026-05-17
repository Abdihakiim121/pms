import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsString } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { IsOptionalResourceId } from '../../../common/decorators/is-resource-id.decorator';

export class ListUsersQueryDto extends PaginationQueryDto {
  @IsOptionalResourceId()
  branchId?: number;

  @IsOptional()
  @IsString()
  search?: string;

  /** Filter by active flag (?isActive=true / false). */
  @IsOptional()
  @Transform(({ value }) => {
    if (value === '' || value === undefined) return undefined;
    return value === 'true' || value === true;
  })
  @IsBoolean()
  isActive?: boolean;
}
