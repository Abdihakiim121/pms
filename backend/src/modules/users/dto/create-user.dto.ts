import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import {
  IsOptionalResourceId,
  IsResourceId,
} from '../../../common/decorators/is-resource-id.decorator';
import { Role } from '../../../common/enums';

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

  /**
   * Branch scope. Branch admins must use their own branch; super admin may set any or null.
   */
  @IsOptional()
  @IsOptionalResourceId()
  branchId?: number;

  /** Prefer when present — links `users.roleId` and syncs legacy `users.role` for built-ins. */
  @IsOptional()
  @IsResourceId()
  roleId?: number;

  /** Required when `roleId` is omitted. */
  @ValidateIf((o: CreateUserDto) => o.roleId == null)
  @IsEnum(Role)
  role?: Role;
}
