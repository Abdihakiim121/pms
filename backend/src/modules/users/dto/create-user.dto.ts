import { Transform } from 'class-transformer';
import {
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

export class CreateUserDto {
  @IsString()
  @MinLength(2)
  @MaxLength(255)
  fullName: string;

  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password: string;

  /** Branch scope. Branch admins always use their own branch; super admin may set any or null. */
  @IsOptional()
  @IsOptionalResourceId()
  branchId?: number;

  @IsResourceId()
  roleId: number;
}
