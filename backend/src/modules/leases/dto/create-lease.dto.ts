import {
  IsISO8601,
  IsNumberString,
  IsOptional,
  IsString,
} from 'class-validator';
import { IsResourceId } from '../../../common/decorators/is-resource-id.decorator';

export class CreateLeaseDto {
  @IsResourceId()
  tenantId: number;

  @IsResourceId()
  unitId: number;

  /** YYYY-MM-DD */
  @IsISO8601()
  startDate: string;

  @IsISO8601()
  endDate: string;

  @IsNumberString()
  monthlyRent: string;

  @IsOptional()
  @IsNumberString()
  deposit?: string;

  @IsOptional()
  @IsString()
  contractFilePath?: string | null;
}
