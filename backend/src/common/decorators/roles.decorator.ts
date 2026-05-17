import { SetMetadata } from '@nestjs/common';
import { ROLES_KEY } from '../constants/meta-keys.const';
import { Role } from '../enums';

export const Roles = (
  ...roles: Role[]
): ReturnType<typeof SetMetadata<string, Role[]>> =>
  SetMetadata(ROLES_KEY, roles);
