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
import {
  FileText,
  LucideAngularModule,
  Plus,
  RotateCw,
  Ban,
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

import {
  BranchesApiService,
  type BranchDto,
} from '../branches/branches-api.service';
import {
  LEASE_STATUSES,
  LeasesApiService,
  type LeaseDto,
  type LeaseStatus,
} from './leases-api.service';
import { LeaseFormDialogComponent } from './lease-form-dialog.component';

type StatusFilter = 'all' | LeaseStatus;

@Component({
  selector: 'app-leases-page',
  standalone: true,
  imports: [
    CommonModule,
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
  templateUrl: './leases-page.component.html',
  styleUrl: './leases-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeasesPageComponent implements OnInit {
  private readonly api = inject(LeasesApiService);
  private readonly branchesApi = inject(BranchesApiService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly dialog = inject(UiDialogService);
  private readonly toast = inject(UiToastService);
  readonly auth = inject(AuthService);

  readonly iconPlus = Plus;
  readonly iconReload = RotateCw;
  readonly iconLease = FileText;
  readonly iconTerminate = Ban;

  readonly statusOptions = LEASE_STATUSES;

  readonly rows = signal<LeaseDto[]>([]);
  readonly total = signal(0);
  readonly pageIndex = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(false);

  readonly branches = signal<BranchDto[]>([]);

  readonly branchFilter = this.fb.control<number | 'all'>('all');
  readonly statusFilter = this.fb.control<StatusFilter>('all');

  readonly canPickBranch = computed(() => this.auth.isSuperAdmin());

  /** Backend only allows create/terminate for these roles (not accountant/staff). */
  readonly canManageLeases = computed(() => {
    if (!this.auth.canAccess(['leases:write'])) return false;
    const r = this.auth.role();
    return (
      r === 'super_admin' ||
      r === 'branch_admin' ||
      r === 'property_manager'
    );
  });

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
    const branch =
      this.branchFilter.value === 'all' ? undefined : this.branchFilter.value;
    const st = this.statusFilter.value;

    this.loading.set(true);
    this.api
      .list(page, limit, branch, st === 'all' ? undefined : st)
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

  onStatusFilterChange(): void {
    this.load(true);
  }

  openCreate(): void {
    const ref = this.dialog.open<LeaseFormDialogComponent, LeaseDto | null>(
      LeaseFormDialogComponent,
      { data: { branches: this.branches() }, width: '720px' },
    );
    ref.afterClosed$.subscribe((lease) => {
      if (lease) {
        this.toast.success(
          'Lease created',
          `Lease #${lease.id} is active; the unit is now occupied.`,
        );
        this.load(true);
      }
    });
  }

  async terminateLease(lease: LeaseDto): Promise<void> {
    if (lease.status !== 'ACTIVE') return;
    const ok = await openUiConfirm(this.dialog, {
      title: 'Terminate lease',
      message:
        'Outstanding pending payment schedules will be waived. The unit will be marked vacant.',
      confirmText: 'Terminate',
      tone: 'danger',
    });
    if (!ok) return;
    this.api.terminate(lease.id).subscribe({
      next: () => {
        this.toast.success('Lease terminated', `Lease #${lease.id} ended.`);
        this.load();
      },
    });
  }

  formatStatus(s: LeaseStatus): string {
    return LEASE_STATUSES.find((x) => x.value === s)?.label ?? s;
  }

  statusTone(s: LeaseStatus): 'success' | 'neutral' | 'warning' {
    switch (s) {
      case 'ACTIVE':
        return 'success';
      case 'TERMINATED':
        return 'warning';
      case 'EXPIRED':
      default:
        return 'neutral';
    }
  }

  formatMoney(v: string): string {
    const n = Number(v);
    if (!Number.isFinite(n)) return v;
    return new Intl.NumberFormat(undefined, {
      maximumFractionDigits: 2,
      minimumFractionDigits: 0,
    }).format(n);
  }

  formatDate(d: string): string {
    if (!d) return '—';
    const [y, m, day] = d.split('-');
    if (!y || !m || !day) return d;
    return `${y}-${m}-${day}`;
  }

  tenantLine(lease: LeaseDto): string {
    return lease.tenant?.fullName ?? '—';
  }

  unitLine(lease: LeaseDto): string {
    const u = lease.unit;
    if (!u) return '—';
    const p = u.property?.name;
    return p ? `${p} · ${u.unitNumber}` : u.unitNumber;
  }
}
