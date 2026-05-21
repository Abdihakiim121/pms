import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  IsOptionalResourceId,
  IsResourceId,
} from '../../../common/decorators/is-resource-id.decorator';

export class UpdateUserDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(255)
  fullName?: string;

  @IsOptional()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  email?: string;

  /** When set, password is re-hashed and refresh sessions are cleared. */
  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password?: string;

  @IsOptional()
  @IsOptionalResourceId()
  branchId?: number;

  @IsOptional()
  @IsResourceId()
  roleId?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
