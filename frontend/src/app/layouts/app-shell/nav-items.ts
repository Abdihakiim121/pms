import {
  LayoutDashboard,
  Building2,
  Home,
  DoorOpen,
  Users,
  FileText,
  Wallet,
  Wrench,
  BarChart3,
  Bell,
  ShieldCheck,
  Compass,
  Briefcase,
  Banknote,
  LifeBuoy,
  Layers,
} from 'lucide-angular';
import type { LucideIconData } from '../../ui/types';

export interface AppNavItem {
  label: string;
  path: string;
  icon: LucideIconData;
  /** Requires ALL listed permissions to be visible. */
  perm?: readonly string[];
  /** Visible when the user has ANY of these permissions. */
  permAny?: readonly string[];
}

export interface AppNavMenu {
  label: string;
  icon: LucideIconData;
  /**
   * Optional aggregate permission filter. When provided, the menu is hidden
   * unless the user has at least one of these. Falls back to child visibility
   * when omitted.
   */
  permAny?: readonly string[];
  children: readonly AppNavItem[];
}

export const APP_NAV_MENUS: readonly AppNavMenu[] = [
  {
    label: 'Overview',
    icon: Compass,
    children: [{ label: 'Dashboard', path: 'dashboard', icon: LayoutDashboard }],
  },
  {
    label: 'Operations',
    icon: Briefcase,
    children: [
      { label: 'Branches', path: 'branches', icon: Building2, perm: ['branches:read'] },
      { label: 'Properties', path: 'properties', icon: Home, perm: ['properties:read'] },
      { label: 'Units', path: 'units', icon: DoorOpen, perm: ['units:read'] },
      { label: 'Tenants', path: 'tenants', icon: Users, perm: ['tenants:read'] },
      { label: 'Leases', path: 'leases', icon: FileText, perm: ['leases:read'] },
    ],
  },
  {
    label: 'Finance',
    icon: Banknote,
    children: [
      { label: 'Payments', path: 'payments', icon: Wallet, perm: ['payments:read'] },
      { label: 'Reports', path: 'reports', icon: BarChart3, perm: ['reports:read'] },
    ],
  },
  {
    label: 'Service',
    icon: LifeBuoy,
    children: [
      { label: 'Maintenance', path: 'maintenance', icon: Wrench, perm: ['maintenance:read'] },
      { label: 'Notifications', path: 'notifications', icon: Bell, perm: ['notifications:read'] },
    ],
  },
  {
    label: 'Management',
    icon: ShieldCheck,
    permAny: ['users:read', 'roles:manage'],
    children: [
      {
        label: 'Users',
        path: 'management/users',
        icon: Users,
        perm: ['users:read'],
      },
      {
        label: 'Roles & permissions',
        path: 'management/roles',
        icon: ShieldCheck,
        perm: ['roles:manage'],
      },
      {
        label: 'Document types',
        path: 'management/tenant-document-types',
        icon: Layers,
        perm: ['roles:manage'],
      },
    ],
  },
];
