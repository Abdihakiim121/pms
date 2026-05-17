import {
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  Length,
} from 'class-validator';
import { PropertyStatus, PropertyType } from '../../../common/enums';
import { IsResourceId } from '../../../common/decorators/is-resource-id.decorator';

export class CreatePropertyDto {
  @IsResourceId()
  branchId: number;

  @IsString()
  @Length(2, 255)
  name: string;

  @IsString()
  @Length(2, 500)
  address: string;

  @IsString()
  @Length(2, 255)
  ownerName: string;

  @IsString()
  @Length(5, 50)
  ownerPhone: string;

  @IsEnum(PropertyType)
  type: PropertyType;

  @IsEnum(PropertyStatus)
  status: PropertyStatus;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  images?: string[];
}
