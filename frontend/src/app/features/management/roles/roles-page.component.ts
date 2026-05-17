import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  LucideAngularModule,
  Plus,
  ShieldCheck,
  Pencil,
  Trash2,
  Save,
  RotateCw,
  Lock,
  Search,
} from 'lucide-angular';

import { UiBadgeComponent } from '../../../ui/badge/ui-badge.component';
import { UiButtonComponent } from '../../../ui/button/ui-button.component';
import { UiCardComponent } from '../../../ui/card/ui-card.component';
import { UiEmptyComponent } from '../../../ui/empty/ui-empty.component';
import { UiPageHeaderComponent } from '../../../ui/page-header/ui-page-header.component';
import { UiSpinnerComponent } from '../../../ui/spinner/ui-spinner.component';
import { UiDialogService } from '../../../ui/dialog/ui-dialog.service';
import { openUiConfirm } from '../../../ui/dialog/ui-confirm.component';
import { UiToastService } from '../../../ui/toast/ui-toast.service';

import { RolesApiService, type RoleDto } from './roles-api.service';
import { PermissionsApiService, type PermissionDto } from './permissions-api.service';
import { RoleFormDialogComponent } from './role-form-dialog.component';

interface PermissionGroup {
  resource: string;
  permissions: PermissionDto[];
}

@Component({
  selector: 'app-roles-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    LucideAngularModule,
    UiPageHeaderComponent,
    UiButtonComponent,
    UiCardComponent,
    UiBadgeComponent,
    UiEmptyComponent,
    UiSpinnerComponent,
  ],
  templateUrl: './roles-page.component.html',
  styleUrl: './roles-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RolesPageComponent implements OnInit {
  private readonly rolesApi = inject(RolesApiService);
  private readonly permissionsApi = inject(PermissionsApiService);
  private readonly dialog = inject(UiDialogService);
  private readonly toast = inject(UiToastService);

  readonly iconPlus = Plus;
  readonly iconShield = ShieldCheck;
  readonly iconEdit = Pencil;
  readonly iconDelete = Trash2;
  readonly iconSave = Save;
  readonly iconReload = RotateCw;
  readonly iconLock = Lock;
  readonly iconSearch = Search;

  readonly roles = signal<RoleDto[]>([]);
  readonly catalogue = signal<PermissionDto[]>([]);
  readonly selectedRoleId = signal<number | null>(null);
  readonly assigned = signal<Set<string>>(new Set());
  readonly originalAssigned = signal<Set<string>>(new Set());

  readonly loadingRoles = signal(false);
  readonly loadingPerms = signal(false);
  readonly saving = signal(false);
  readonly filter = signal('');

  readonly selectedRole = computed<RoleDto | null>(
    () => this.roles().find((r) => r.id === this.selectedRoleId()) ?? null,
  );

  readonly isSuperAdminRole = computed(
    () => this.selectedRole()?.name === 'SUPER_ADMIN',
  );

  readonly isLocked = computed(() => this.isSuperAdminRole());

  readonly hasChanges = computed(() => {
    const a = this.assigned();
    const o = this.originalAssigned();
    if (a.size !== o.size) return true;
    for (const k of a) if (!o.has(k)) return true;
    return false;
  });

  readonly filteredGroups = computed<PermissionGroup[]>(() => {
    const q = this.filter().trim().toLowerCase();
    const groups = new Map<string, PermissionDto[]>();
    for (const p of this.catalogue()) {
      if (q && !p.key.toLowerCase().includes(q)) continue;
      const resource = p.key === '*' ? 'Wildcard' : (p.key.split(':')[0] ?? p.key);
      const arr = groups.get(resource) ?? [];
      arr.push(p);
      groups.set(resource, arr);
    }
    return Array.from(groups.entries())
      .map(([resource, permissions]) => ({ resource, permissions }))
      .sort((a, b) => a.resource.localeCompare(b.resource));
  });

  ngOnInit(): void {
    this.loadRoles();
    this.loadCatalogue();
  }

  loadRoles(): void {
    this.loadingRoles.set(true);
    this.rolesApi.list().subscribe({
      next: (rs) => {
        this.roles.set(rs);
        this.loadingRoles.set(false);
        const current = this.selectedRoleId();
        if (current == null && rs.length) {
          this.selectRole(rs[0]);
        } else if (current != null && !rs.find((r) => r.id === current)) {
          this.selectedRoleId.set(null);
          this.assigned.set(new Set());
          this.originalAssigned.set(new Set());
        }
      },
      error: () => this.loadingRoles.set(false),
    });
  }

  loadCatalogue(): void {
    this.permissionsApi.list().subscribe({
      next: (ps) => this.catalogue.set(ps),
      error: () => {
        /* surfaced via permission editor empty state if needed */
      },
    });
  }

  selectRole(role: RoleDto): void {
    if (this.hasChanges()) {
      const confirm = window.confirm(
        'You have unsaved permission changes. Discard them?',
      );
      if (!confirm) return;
    }
    this.selectedRoleId.set(role.id);
    this.loadingPerms.set(true);
    this.assigned.set(new Set());
    this.originalAssigned.set(new Set());

    this.rolesApi.getPermissions(role.id).subscribe({
      next: (perms) => {
        const s = new Set(perms);
        this.assigned.set(new Set(s));
        this.originalAssigned.set(new Set(s));
        this.loadingPerms.set(false);
      },
      error: () => this.loadingPerms.set(false),
    });
  }

  togglePermission(key: string): void {
    if (this.isLocked()) return;
    this.assigned.update((set) => {
      const next = new Set(set);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  isAssigned(key: string): boolean {
    return this.assigned().has(key);
  }

  selectAllInGroup(group: PermissionGroup, value: boolean): void {
    if (this.isLocked()) return;
    this.assigned.update((set) => {
      const next = new Set(set);
      for (const p of group.permissions) {
        if (value) next.add(p.key);
        else next.delete(p.key);
      }
      return next;
    });
  }

  groupAllChecked(group: PermissionGroup): boolean {
    return group.permissions.every((p) => this.assigned().has(p.key));
  }

  groupSomeChecked(group: PermissionGroup): boolean {
    const some = group.permissions.some((p) => this.assigned().has(p.key));
    return some && !this.groupAllChecked(group);
  }

  savePermissions(): void {
    const role = this.selectedRole();
    if (!role || this.isLocked()) return;
    this.saving.set(true);
    const perms = Array.from(this.assigned());
    this.rolesApi.replacePermissions(role.id, perms).subscribe({
      next: (saved) => {
        const s = new Set(saved);
        this.assigned.set(new Set(s));
        this.originalAssigned.set(new Set(s));
        this.saving.set(false);
        this.toast.success(
          'Permissions saved',
          `${role.name}: ${saved.length} permission${saved.length === 1 ? '' : 's'}.`,
        );
      },
      error: () => this.saving.set(false),
    });
  }

  resetPermissions(): void {
    this.assigned.set(new Set(this.originalAssigned()));
  }

  openCreate(): void {
    const ref = this.dialog.open<RoleFormDialogComponent, RoleDto | null>(
      RoleFormDialogComponent,
      { data: { role: null }, width: '520px' },
    );
    ref.afterClosed$.subscribe((r) => {
      if (r) {
        this.toast.success('Role created', r.name);
        this.loadRoles();
        this.selectedRoleId.set(r.id);
        this.selectRole(r);
      }
    });
  }

  openEdit(role: RoleDto): void {
    const ref = this.dialog.open<RoleFormDialogComponent, RoleDto | null>(
      RoleFormDialogComponent,
      { data: { role }, width: '520px' },
    );
    ref.afterClosed$.subscribe((r) => {
      if (r) {
        this.toast.success('Role updated', r.name);
        this.roles.update((list) => list.map((x) => (x.id === r.id ? r : x)));
      }
    });
  }

  async deleteRole(role: RoleDto): Promise<void> {
    if (role.isSystem) {
      this.toast.warning(
        'Built-in role',
        'System roles cannot be deleted.',
      );
      return;
    }
    const ok = await openUiConfirm(this.dialog, {
      title: 'Delete role',
      message: `Delete "${role.name}"? This cannot be undone.`,
      confirmText: 'Delete',
      tone: 'danger',
    });
    if (!ok) return;

    this.rolesApi.remove(role.id).subscribe({
      next: () => {
        this.toast.success('Role deleted', role.name);
        this.roles.update((list) => list.filter((x) => x.id !== role.id));
        if (this.selectedRoleId() === role.id) {
          this.selectedRoleId.set(null);
          this.assigned.set(new Set());
          this.originalAssigned.set(new Set());
        }
      },
    });
  }
}
