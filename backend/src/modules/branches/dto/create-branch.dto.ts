import { IsOptional, IsString, Length } from 'class-validator';

export class CreateBranchDto {
  @IsString()
  @Length(2, 255)
  name: string;

  @IsString()
  @Length(2, 500)
  location: string;

  @IsString()
  @Length(5, 50)
  phone: string;

  @IsOptional()
  isActive?: boolean;
}
