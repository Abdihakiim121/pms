import {
  IsEnum,
  IsISO8601,
  IsNumberString,
  IsOptional,
  IsString,
} from 'class-validator';
import { PaymentMethod } from '../../../common/enums';
import { IsResourceId } from '../../../common/decorators/is-resource-id.decorator';

export class RecordPaymentDto {
  @IsResourceId()
  scheduleId: number;

  @IsNumberString()
  amount: string;

  @IsEnum(PaymentMethod)
  method: PaymentMethod;

  @IsOptional()
  @IsString()
  reference?: string | null;

  @IsOptional()
  @IsString()
  notes?: string | null;

  @IsOptional()
  @IsISO8601()
  paidAt?: string;
}
