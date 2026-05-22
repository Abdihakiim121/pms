import type { Routes } from '@angular/router';
import { authGuard } from './core/auth/auth.guard';
import { guestGuard } from './core/auth/guest.guard';
import {
  permissionAnyGuard,
  permissionGuard,
} from './core/auth/permission.guard';

function stubPage(
  path: string,
  title: string,
  perms?: readonly string[],
): Routes[number] {
  return {
    path,
    loadComponent: () =>
      import('./pages/stub/stub-page.component').then((m) => m.StubPageComponent),
    data: { title },
    ...(perms?.length
      ? { canActivate: [permissionGuard(perms)] }
      : {}),
  };
}

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./pages/login/login.component').then((m) => m.LoginComponent),
    data: { title: 'Sign in' },
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./layouts/app-shell/app-shell.component').then(
        (m) => m.AppShellComponent,
      ),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./pages/dashboard/dashboard.component').then(
            (m) => m.DashboardComponent,
          ),
        data: { title: 'Dashboard' },
      },
      {
        path: 'branches',
        canActivate: [permissionGuard(['branches:read'])],
        loadComponent: () =>
          import('./features/branches/branches-page.component').then(
            (m) => m.BranchesPageComponent,
          ),
        data: { title: 'Branches' },
      },
      {
        path: 'properties',
        canActivate: [permissionGuard(['properties:read'])],
        loadComponent: () =>
          import('./features/properties/properties-page.component').then(
            (m) => m.PropertiesPageComponent,
          ),
        data: { title: 'Properties' },
      },
      {
        path: 'units',
        canActivate: [permissionGuard(['units:read'])],
        loadComponent: () =>
          import('./features/units/units-page.component').then(
            (m) => m.UnitsPageComponent,
          ),
        data: { title: 'Units' },
      },
      {
        path: 'tenants',
        canActivate: [permissionGuard(['tenants:read'])],
        loadComponent: () =>
          import('./features/tenants/tenants-page.component').then(
            (m) => m.TenantsPageComponent,
          ),
        data: { title: 'Tenants' },
      },
      {
        path: 'leases',
        canActivate: [permissionGuard(['leases:read'])],
        loadComponent: () =>
          import('./features/leases/leases-page.component').then(
            (m) => m.LeasesPageComponent,
          ),
        data: { title: 'Leases' },
      },
      {
        path: 'payments',
        canActivate: [permissionGuard(['payments:read'])],
        loadComponent: () =>
          import('./features/payments/payments-page.component').then(
            (m) => m.PaymentsPageComponent,
          ),
        data: { title: 'Payments' },
      },
      {
        path: 'maintenance',
        canActivate: [permissionGuard(['maintenance:read'])],
        loadComponent: () =>
          import('./features/maintenance/maintenance-page.component').then(
            (m) => m.MaintenancePageComponent,
          ),
        data: { title: 'Maintenance' },
      },
      {
        path: 'reports',
        canActivate: [permissionGuard(['reports:read'])],
        loadComponent: () =>
          import('./features/reports/reports-page.component').then(
            (m) => m.ReportsPageComponent,
          ),
        data: { title: 'Reports' },
      },
      {
        path: 'notifications',
        canActivate: [permissionGuard(['notifications:read'])],
        loadComponent: () =>
          import('./features/notifications/notifications-page.component').then(
            (m) => m.NotificationsPageComponent,
          ),
        data: { title: 'Notifications' },
      },
      {
        path: 'management',
        canActivate: [permissionAnyGuard(['users:read', 'roles:manage'])],
        loadComponent: () =>
          import('./features/management/management-layout.component').then(
            (m) => m.ManagementLayoutComponent,
          ),
        data: { title: 'Management' },
        children: [
          {
            path: '',
            pathMatch: 'full',
            loadComponent: () =>
              import('./features/management/management-redirect.component').then(
                (m) => m.ManagementRedirectComponent,
              ),
          },
          {
            path: 'users',
            canActivate: [permissionGuard(['users:read'])],
            loadComponent: () =>
              import('./features/users/users-page.component').then(
                (m) => m.UsersPageComponent,
              ),
            data: { title: 'Users' },
          },
          {
            path: 'roles',
            canActivate: [permissionGuard(['roles:manage'])],
            loadComponent: () =>
              import('./features/management/roles/roles-page.component').then(
                (m) => m.RolesPageComponent,
              ),
            data: { title: 'Roles & permissions' },
          },
          {
            path: 'tenant-document-types',
            canActivate: [permissionGuard(['roles:manage'])],
            loadComponent: () =>
              import(
                './features/management/tenant-document-types/tenant-document-types-page.component'
              ).then((m) => m.TenantDocumentTypesPageComponent),
            data: { title: 'Document types' },
          },
        ],
      },
      { path: 'users', redirectTo: 'management/users', pathMatch: 'full' },
      { path: 'roles', redirectTo: 'management/roles', pathMatch: 'full' },
      {
        path: 'tenant-document-types',
        redirectTo: 'management/tenant-document-types',
        pathMatch: 'full',
      },
    ],
  },
  { path: '**', redirectTo: 'dashboard' },
];
