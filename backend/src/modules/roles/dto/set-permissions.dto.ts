import { ArrayUnique, IsArray, IsEnum } from 'class-validator';
import { Permission } from '../../../common/enums';

export class SetPermissionsDto {
  @IsArray()
  @ArrayUnique()
  @IsEnum(Permission, { each: true })
  permissions: Permission[];
}
