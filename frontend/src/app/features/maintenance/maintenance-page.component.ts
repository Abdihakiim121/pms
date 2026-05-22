import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { SlicePipe } from '@angular/common';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import {
  LucideAngularModule,
  Plus,
  RotateCw,
  Wrench,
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
import { UiToastService } from '../../ui/toast/ui-toast.service';
import { BranchesApiService, type BranchDto } from '../branches/branches-api.service';
import {
  MaintenanceApiService,
  MAINTENANCE_STATUSES,
  type MaintenanceRequestDto,
  type MaintenanceStatus,
} from './maintenance-api.service';
import { MaintenanceFormDialogComponent } from './maintenance-form-dialog.component';

@Component({
  selector: 'app-maintenance-page',
  standalone: true,
  imports: [
    SlicePipe,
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
  templateUrl: './maintenance-page.component.html',
  styleUrl: './maintenance-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MaintenancePageComponent implements OnInit {
  private readonly api = inject(MaintenanceApiService);
  private readonly branchesApi = inject(BranchesApiService);
  private readonly dialog = inject(UiDialogService);
  private readonly toast = inject(UiToastService);
  private readonly fb = inject(NonNullableFormBuilder);
  readonly auth = inject(AuthService);

  readonly iconPlus = Plus;
  readonly iconReload = RotateCw;
  readonly iconWrench = Wrench;

  readonly statusOptions = MAINTENANCE_STATUSES;

  readonly rows = signal<MaintenanceRequestDto[]>([]);
  readonly total = signal(0);
  readonly pageIndex = signal(1);
  readonly pageSize = signal(20);
  readonly loading = signal(false);

  readonly branches = signal<BranchDto[]>([]);

  readonly branchFilter = this.fb.control<number | 'all'>('all');
  readonly statusFilter = this.fb.control<MaintenanceStatus | 'all'>('all');

  readonly canPickBranch = computed(() => this.auth.isSuperAdmin());
  readonly canWrite = computed(() => this.auth.canAccess(['maintenance:write']));

  ngOnInit(): void {
    if (this.canPickBranch()) {
      this.branchesApi.listSafe().subscribe({ next: (b) => this.branches.set(b) });
    }
    this.load();
  }

  load(resetPage = false): void {
    if (resetPage) this.pageIndex.set(1);
    const branchId = this.branchFilter.value === 'all' ? undefined : this.branchFilter.value;
    const status = this.statusFilter.value === 'all' ? undefined : this.statusFilter.value;
    this.loading.set(true);
    this.api.list(this.pageIndex(), this.pageSize(), branchId, status).subscribe({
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
    const ref = this.dialog.open<MaintenanceFormDialogComponent, MaintenanceRequestDto>(
      MaintenanceFormDialogComponent,
      { data: {}, width: '520px' },
    );
    ref.afterClosed$.subscribe((result) => {
      if (result) {
        this.toast.success('Request created', result.title);
        this.load(true);
      }
    });
  }

  openEdit(request: MaintenanceRequestDto): void {
    const ref = this.dialog.open<MaintenanceFormDialogComponent, MaintenanceRequestDto>(
      MaintenanceFormDialogComponent,
      { data: { request }, width: '520px' },
    );
    ref.afterClosed$.subscribe((result) => {
      if (result) {
        this.toast.success('Request updated', result.title);
        this.load();
      }
    });
  }

  statusTone(s: MaintenanceStatus): 'info' | 'warning' | 'success' {
    switch (s) {
      case 'IN_PROGRESS': return 'warning';
      case 'COMPLETED': return 'success';
      default: return 'info';
    }
  }

  statusLabel(s: MaintenanceStatus): string {
    return MAINTENANCE_STATUSES.find((x) => x.value === s)?.label ?? s;
  }

  unitLabel(r: MaintenanceRequestDto): string {
    const u = r.unit;
    if (!u) return '—';
    return u.property?.name ? `${u.property.name} · ${u.unitNumber}` : u.unitNumber;
  }
}
