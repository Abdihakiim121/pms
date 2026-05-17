import { IsEnum, IsOptional, IsString } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { PaymentScheduleStatus } from '../../../common/enums';
import { IsOptionalResourceId } from '../../../common/decorators/is-resource-id.decorator';

export class ListPaymentsQueryDto extends PaginationQueryDto {
  @IsOptionalResourceId()
  branchId?: number;

  /** yyyy-MM */
  @IsOptional()
  @IsString()
  month?: string;

  @IsOptional()
  @IsEnum(PaymentScheduleStatus)
  status?: PaymentScheduleStatus;

  @IsOptionalResourceId()
  tenantId?: number;
}
