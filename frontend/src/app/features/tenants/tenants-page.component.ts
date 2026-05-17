import { CommonModule } from '@angular/common';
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
import { toSignal } from '@angular/core/rxjs-interop';
import { startWith } from 'rxjs/operators';
import {
  LucideAngularModule,
  Paperclip,
  Pencil,
  Plus,
  RotateCw,
  Search,
  Trash2,
  Users,
} from 'lucide-angular';

import { AuthService } from '../../core/auth/auth.service';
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

import {
  BranchesApiService,
  type BranchDto,
} from '../branches/branches-api.service';
import {
  TenantsApiService,
  type TenantDto,
} from './tenants-api.service';
import { TenantFormDialogComponent } from './tenant-form-dialog.component';
import { TenantDocumentsDialogComponent } from './tenant-documents-dialog.component';

@Component({
  selector: 'app-tenants-page',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    LucideAngularModule,
    UiPageHeaderComponent,
    UiButtonComponent,
    UiCardComponent,
    UiEmptyComponent,
    UiPaginationComponent,
    UiSkeletonComponent,
    UiToolbarComponent,
  ],
  templateUrl: './tenants-page.component.html',
  styleUrl: './tenants-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TenantsPageComponent implements OnInit {
  private readonly api = inject(TenantsApiService);
  private readonly branchesApi = inject(BranchesApiService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly dialog = inject(UiDialogService);
  private readonly toast = inject(UiToastService);
  readonly auth = inject(AuthService);

  readonly iconPlus = Plus;
  readonly iconSearch = Search;
  readonly iconEdit = Pencil;
  readonly iconDocs = Paperclip;
  readonly iconDelete = Trash2;
  readonly iconReload = RotateCw;
  readonly iconTenants = Users;

  readonly rows = signal<TenantDto[]>([]);
  readonly total = signal(0);
  readonly pageIndex = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(false);

  readonly branches = signal<BranchDto[]>([]);

  readonly search = this.fb.control('');
  readonly branchFilter = this.fb.control<number | 'all'>('all');

  private readonly searchSnap = toSignal(
    this.search.valueChanges.pipe(startWith(this.search.value)),
    { initialValue: '' },
  );

  private readonly branchFilterSnap = toSignal(
    this.branchFilter.valueChanges.pipe(
      startWith(this.branchFilter.value),
    ),
    { initialValue: 'all' as number | 'all' },
  );

  /** True when list request is narrowed so an empty table is not “no data yet”. */
  readonly hasActiveFilters = computed(() => {
    if ((this.searchSnap() ?? '').trim().length > 0) return true;
    if (this.canPickBranch() && this.branchFilterSnap() !== 'all') return true;
    return false;
  });

  readonly canWrite = computed(() =>
    this.auth.canAccess(['tenants:write']),
  );
  readonly canPickBranch = computed(() => this.auth.isSuperAdmin());

  ngOnInit(): void {
    if (this.canPickBranch()) {
      this.branchesApi.listSafe().subscribe({ next: (b) => this.branches.set(b) });
    }
    this.load();
  }

  load(resetPage = false): void {
    if (resetPage) this.pageIndex.set(1);
    const page = this.pageIndex();
    const limit = this.pageSize();
    const branchId =
      this.branchFilter.value === 'all' ? undefined : this.branchFilter.value;

    this.loading.set(true);
    this.api
      .list(page, limit, this.search.value || undefined, branchId)
      .subscribe({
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

  onBranchFilterChange(value: string): void {
    if (value === 'all') this.branchFilter.setValue('all');
    else this.branchFilter.setValue(Number(value));
    this.load(true);
  }

  openCreate(): void {
    const ref = this.dialog.open<TenantFormDialogComponent, TenantDto | null>(
      TenantFormDialogComponent,
      { data: { tenant: null, branches: this.branches() }, width: '640px' },
    );
    ref.afterClosed$.subscribe((t) => {
      if (t) {
        this.toast.success('Tenant added', `${t.fullName} is in the directory.`);
        this.load(true);
      }
    });
  }

  openEdit(tenant: TenantDto): void {
    const ref = this.dialog.open<TenantFormDialogComponent, TenantDto | null>(
      TenantFormDialogComponent,
      { data: { tenant, branches: this.branches() }, width: '640px' },
    );
    ref.afterClosed$.subscribe((t) => {
      if (t) {
        this.toast.success('Tenant updated', `${t.fullName} saved.`);
        this.load();
      }
    });
  }

  openDocuments(tenant: TenantDto): void {
    this.dialog.open(TenantDocumentsDialogComponent, {
      data: { tenant },
      width: '640px',
    });
  }

  async removeTenant(tenant: TenantDto): Promise<void> {
    const ok = await openUiConfirm(this.dialog, {
      title: 'Remove tenant',
      message: `Remove ${tenant.fullName} from the directory? They can be restored from the database if needed.`,
      confirmText: 'Remove',
      tone: 'danger',
    });
    if (!ok) return;
    this.api.remove(tenant.id).subscribe({
      next: () => {
        this.toast.success('Tenant removed', `${tenant.fullName} was archived.`);
        this.load();
      },
    });
  }
}
