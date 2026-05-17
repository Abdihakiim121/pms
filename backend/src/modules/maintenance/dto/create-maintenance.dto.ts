import { Type } from 'class-transformer';
import {
  IsInt,
  IsNumberString,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { IsResourceId } from '../../../common/decorators/is-resource-id.decorator';

export class CreateMaintenanceDto {
  @IsResourceId()
  unitId: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  tenantId?: number;

  @IsString()
  title: string;

  @IsString()
  description: string;

  @IsOptional()
  @IsNumberString()
  cost?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  assignedToId?: number;
}
