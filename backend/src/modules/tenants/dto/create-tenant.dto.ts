import { IsEmail, IsOptional, IsString, Length } from 'class-validator';
import { IsResourceId } from '../../../common/decorators/is-resource-id.decorator';

export class CreateTenantDto {
  @IsResourceId()
  branchId: number;

  @IsString()
  @Length(2, 255)
  fullName: string;

  @IsString()
  @Length(5, 50)
  phone: string;

  @IsOptional()
  @IsEmail()
  email?: string | null;

  @IsOptional()
  @IsString()
  nationalId?: string | null;

  @IsOptional()
  @IsString()
  emergencyContact?: string | null;

  @IsOptional()
  @IsString()
  emergencyPhone?: string | null;
}
