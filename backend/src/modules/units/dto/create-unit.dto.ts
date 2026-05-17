import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNumberString,
  IsOptional,
} from 'class-validator';
import { UnitStatus } from '../../../common/enums';
import { IsResourceId } from '../../../common/decorators/is-resource-id.decorator';

export class CreateUnitDto {
  @IsResourceId()
  propertyId: number;

  /** FK to `property_unit_slots` — label is defined per property. */
  @IsResourceId()
  propertyUnitSlotId: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  floor?: number | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  bedrooms?: number | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  bathrooms?: number | null;

  @IsNumberString()
  rentAmount: string;

  @IsEnum(UnitStatus)
  status: UnitStatus;
}
