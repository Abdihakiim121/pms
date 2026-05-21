import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
} from '@angular/forms';
import {
  LucideAngularModule,
  Plus,
  Search,
  Pencil,
  Trash2,
  Users as UsersIcon,
  RotateCw,
} from 'lucide-angular';

import { AuthService } from '../../core/auth/auth.service';
import { UiBadgeComponent } from '../../ui/badge/ui-badge.component';
import { UiButtonComponent } from '../../ui/button/ui-button.component';
import { UiCardComponent } from '../../ui/card/ui-card.component';
import { UiEmptyComponent } from '../../ui/empty/ui-empty.component';
import { UiPageHeaderComponent } from '../../ui/page-header/ui-page-header.component';
import { UiPaginationComponent } from '../../ui/pagination/ui-pagination.component';
import { UiSkeletonComponent } from '../../ui/skeleton/ui-skeleton.component';
import { UiToolbarComponent } from '../../ui/toolbar/ui-toolbar.component';
import { UiDialogService } from '../../ui/dialog/ui-dialog.service';
import { openUiConfirm } from '../../ui/dialog/ui-confirm.component';
import { UiToastService } from '../../ui/toast/ui-toast.service';
import type { AuthUserSummary } from '../../core/models/auth-user.model';
import { UsersApiService } from './users-api.service';
import { UserFormDialogComponent } from './user-form-dialog.component';

@Component({
  selector: 'app-users-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    LucideAngularModule,
    UiPageHeaderComponent,
    UiButtonComponent,
    UiCardComponent,
    UiBadgeComponent,
    UiEmptyComponent,
    UiPaginationComponent,
    UiSkeletonComponent,
    UiToolbarComponent,
  ],
  templateUrl: './users-page.component.html',
  styleUrl: './users-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UsersPageComponent implements OnInit {
  private readonly api = inject(UsersApiService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly dialog = inject(UiDialogService);
  private readonly toast = inject(UiToastService);
  readonly auth = inject(AuthService);

  readonly iconPlus = Plus;
  readonly iconSearch = Search;
  readonly iconEdit = Pencil;
  readonly iconDelete = Trash2;
  readonly iconUsers = UsersIcon;
  readonly iconReload = RotateCw;

  readonly rows = signal<AuthUserSummary[]>([]);
  readonly total = signal(0);
  readonly pageIndex = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(false);

  readonly search = this.fb.control('');
  readonly statusFilter = this.fb.control<'all' | 'active' | 'inactive'>('all');

  readonly canWrite = computed(() => this.auth.canAccess(['users:write']));

  ngOnInit(): void {
    this.load();
  }

  load(resetPage = false): void {
    if (resetPage) this.pageIndex.set(1);
    const page = this.pageIndex();
    const limit = this.pageSize();
    const status = this.statusFilter.value;
    const isActive =
      status === 'active' ? true : status === 'inactive' ? false : undefined;

    this.loading.set(true);
    this.api.list(page, limit, this.search.value || undefined, isActive).subscribe({
      next: (res) => {
        this.rows.set(res.data);
        this.total.set(res.total);
        this.pageIndex.set(res.page);
        this.pageSize.set(res.limit);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  onPageChange(page: number): void {
    this.pageIndex.set(page);
    this.load();
  }

  openCreate(): void {
    const ref = this.dialog.open<UserFormDialogComponent, AuthUserSummary | null>(
      UserFormDialogComponent,
      { data: { user: null }, width: '640px' },
    );
    ref.afterClosed$.subscribe((u) => {
      if (u) {
        this.toast.success('User created', `${u.fullName} can now sign in.`);
        this.load(true);
      }
    });
  }

  openEdit(user: AuthUserSummary): void {
    const ref = this.dialog.open<UserFormDialogComponent, AuthUserSummary | null>(
      UserFormDialogComponent,
      { data: { user }, width: '640px' },
    );
    ref.afterClosed$.subscribe((u) => {
      if (u) {
        this.toast.success('User updated', `${u.fullName} has been saved.`);
        this.load();
      }
    });
  }

  async deleteUser(user: AuthUserSummary): Promise<void> {
    const ok = await openUiConfirm(this.dialog, {
      title: 'Delete user',
      message: `Delete ${user.fullName}? This cannot be undone.`,
      confirmText: 'Delete',
      tone: 'danger',
    });
    if (!ok) return;

    this.api.remove(user.id).subscribe({
      next: () => {
        this.toast.success('User deleted', `${user.fullName} has been removed.`);
        this.load();
      },
    });
  }

  roleTone(role: string | null | undefined): 'brand' | 'info' | 'neutral' {
    if (role === 'super_admin') return 'brand';
    if (role === 'branch_admin') return 'info';
    return 'neutral';
  }

  formatRole(role: string | null | undefined): string {
    if (!role) return 'Unknown';
    return role
      .split('_')
      .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
      .join(' ');
  }
}
