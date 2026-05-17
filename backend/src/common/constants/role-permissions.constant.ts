import { Role } from '../enums/role.enum';
import { Permission } from '../enums/permission.enum';

/**
 * Static role → permission mapping. Permissions are embedded in the JWT at
 * login, so changes here only take effect on next token issue.
 */
export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  [Role.SUPER_ADMIN]: [Permission.WILDCARD],

  [Role.BRANCH_ADMIN]: [
    Permission.BRANCHES_READ,
    Permission.PROPERTIES_READ,
    Permission.PROPERTIES_WRITE,
    Permission.UNITS_READ,
    Permission.UNITS_WRITE,
    Permission.TENANTS_READ,
    Permission.TENANTS_WRITE,
    Permission.LEASES_READ,
    Permission.LEASES_WRITE,
    Permission.PAYMENTS_READ,
    Permission.PAYMENTS_WRITE,
    Permission.MAINTENANCE_READ,
    Permission.MAINTENANCE_WRITE,
    Permission.REPORTS_READ,
    Permission.USERS_READ,
    Permission.USERS_WRITE,
    Permission.NOTIFICATIONS_READ,
    Permission.NOTIFICATIONS_WRITE,
    Permission.ROLES_MANAGE,
  ],

  [Role.ACCOUNTANT]: [
    Permission.PAYMENTS_READ,
    Permission.PAYMENTS_WRITE,
    Permission.REPORTS_READ,
    Permission.TENANTS_READ,
    Permission.LEASES_READ,
  ],

  [Role.PROPERTY_MANAGER]: [
    Permission.PROPERTIES_READ,
    Permission.PROPERTIES_WRITE,
    Permission.UNITS_READ,
    Permission.UNITS_WRITE,
    Permission.TENANTS_READ,
    Permission.TENANTS_WRITE,
    Permission.LEASES_READ,
    Permission.LEASES_WRITE,
    Permission.MAINTENANCE_READ,
    Permission.MAINTENANCE_WRITE,
    Permission.REPORTS_READ,
  ],

  [Role.STAFF]: [
    Permission.PROPERTIES_READ,
    Permission.UNITS_READ,
    Permission.TENANTS_READ,
    Permission.LEASES_READ,
    Permission.PAYMENTS_READ,
    Permission.PAYMENTS_WRITE,
    Permission.MAINTENANCE_READ,
  ],
};
