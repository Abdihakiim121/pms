export enum Permission {
  /** Super admin bypass — matches all permission checks. */
  WILDCARD = '*',

  BRANCHES_READ = 'branches:read',
  BRANCHES_WRITE = 'branches:write',

  PROPERTIES_READ = 'properties:read',
  PROPERTIES_WRITE = 'properties:write',

  UNITS_READ = 'units:read',
  UNITS_WRITE = 'units:write',

  TENANTS_READ = 'tenants:read',
  TENANTS_WRITE = 'tenants:write',

  LEASES_READ = 'leases:read',
  LEASES_WRITE = 'leases:write',

  PAYMENTS_READ = 'payments:read',
  PAYMENTS_WRITE = 'payments:write',

  MAINTENANCE_READ = 'maintenance:read',
  MAINTENANCE_WRITE = 'maintenance:write',

  REPORTS_READ = 'reports:read',

  USERS_READ = 'users:read',
  USERS_WRITE = 'users:write',

  NOTIFICATIONS_READ = 'notifications:read',
  NOTIFICATIONS_WRITE = 'notifications:write',

  /** Manage dynamic roles + role/permission assignments. */
  ROLES_MANAGE = 'roles:manage',
}
