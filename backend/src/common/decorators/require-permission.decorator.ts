import { SetMetadata } from '@nestjs/common';
import { Permission } from '../enums/permission.enum';

export const PERMISSIONS_KEY = 'permissions';

/**
 * Declare permissions required to invoke a handler. Use with
 * Global `JwtAuthGuard` on the app + `RolesGuard` + `PermissionsGuard` on the
 * controller. All listed permissions must be present
 * on the caller's token; `Permission.WILDCARD` short-circuits the check.
 */
export const RequirePermission = (...perms: Permission[]) =>
  SetMetadata(PERMISSIONS_KEY, perms);
