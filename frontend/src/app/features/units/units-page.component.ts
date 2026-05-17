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
  DoorOpen,
  LucideAngularModule,
  Pencil,
  Plus,
  RotateCw,
  Search,
  Trash2,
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
  PropertiesApiService,
  type PropertyDto,
} from '../properties/properties-api.service';
import {
  UNIT_STATUSES,
  UnitsApiService,
  type UnitDto,
  type UnitStatus,
} from './units-api.service';
import { UnitFormDialogComponent } from './unit-form-dialog.component';

type StatusFilter = 'all' | UnitStatus;
type BranchFilter = 'all' | number;
type PropertyFilter = 'all' | number;

@Component({
  selector: 'app-units-page',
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
  templateUrl: './units-page.component.html',
  styleUrl: './units-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UnitsPageComponent implements OnInit {
  private readonly api = inject(UnitsApiService);
  private readonly propertiesApi = inject(PropertiesApiService);
  private readonly branchesApi = inject(BranchesApiService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly dialog = inject(UiDialogService);
  private readonly toast = inject(UiToastService);
  readonly auth = inject(AuthService);

  readonly iconPlus = Plus;
  readonly iconSearch = Search;
  readonly iconEdit = Pencil;
  readonly iconDelete = Trash2;
  readonly iconReload = RotateCw;
  readonly iconUnit = DoorOpen;

  readonly statusOptions = UNIT_STATUSES;

  readonly rows = signal<UnitDto[]>([]);
  readonly total = signal(0);
  readonly pageIndex = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(false);

  readonly branches = signal<BranchDto[]>([]);
  readonly properties = signal<PropertyDto[]>([]);

  readonly search = this.fb.control('');
  readonly statusFilter = this.fb.control<StatusFilter>('all');
  readonly branchFilter = this.fb.control<BranchFilter>('all');
  readonly propertyFilter = this.fb.control<PropertyFilter>('all');

  readonly canWrite = computed(() => this.auth.canAccess(['units:write']));
  readonly canPickBranch = computed(() => this.auth.isSuperAdmin());

  /**
   * Backend doesn't expose a search query for /units, so unit-number search
   * filters the current page client-side. Branch / property / status filters
   * are server-side via the request.
   */
  readonly filteredRows = computed<UnitDto[]>(() => {
    const q = (this.search.value ?? '').trim().toLowerCase();
    if (!q) return this.rows();
    return this.rows().filter((u) =>
      u.unitNumber.toLowerCase().includes(q),
    );
  });

  ngOnInit(): void {
    if (this.canPickBranch()) {
      this.branchesApi.listSafe().subscribe({
        next: (bs) => this.branches.set(bs),
      });
    }
    this.loadProperties();
    this.load();
  }

  load(resetPage = false): void {
    if (resetPage) this.pageIndex.set(1);

    const page = this.pageIndex();
    const limit = this.pageSize();
    const branch = this.branchFilter.value;
    const property = this.propertyFilter.value;
    const status = this.statusFilter.value;

    this.loading.set(true);
    this.api
      .list(
        page,
        limit,
        branch === 'all' ? undefined : branch,
        property === 'all' ? undefined : property,
        status === 'all' ? undefined : status,
      )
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

  /** Reload the property picker scoped to the active branch filter. */
  loadProperties(): void {
    const branch = this.branchFilter.value;
    this.propertiesApi
      .listSafe(branch === 'all' ? undefined : branch)
      .subscribe({ next: (ps) => this.properties.set(ps) });
  }

  onPageChange(page: number): void {
    this.pageIndex.set(page);
    this.load();
  }

  onBranchFilterChange(value: string): void {
    this.branchFilter.setValue(value === 'all' ? 'all' : Number(value));
    // Branch change invalidates the property picker.
    this.propertyFilter.setValue('all');
    this.loadProperties();
    this.load(true);
  }

  onPropertyFilterChange(value: string): void {
    this.propertyFilter.setValue(value === 'all' ? 'all' : Number(value));
    this.load(true);
  }

  openCreate(): void {
    const ref = this.dialog.open<UnitFormDialogComponent, UnitDto | null>(
      UnitFormDialogComponent,
      {
        data: { unit: null, branches: this.branches() },
        width: '720px',
      },
    );
    ref.afterClosed$.subscribe((u) => {
      if (u) {
        this.toast.success(
          'Unit created',
          `${u.property?.name ?? 'Unit'} · ${u.unitNumber} added.`,
        );
        this.load(true);
      }
    });
  }

  openEdit(unit: UnitDto): void {
    const ref = this.dialog.open<UnitFormDialogComponent, UnitDto | null>(
      UnitFormDialogComponent,
      {
        data: { unit, branches: this.branches() },
        width: '720px',
      },
    );
    ref.afterClosed$.subscribe((u) => {
      if (u) {
        this.toast.success(
          'Unit updated',
          `${u.property?.name ?? 'Unit'} · ${u.unitNumber} saved.`,
        );
        this.load();
      }
    });
  }

  async deleteUnit(unit: UnitDto): Promise<void> {
    if (unit.status === 'OCCUPIED') {
      this.toast.warning(
        'Unit is occupied',
        'End the active lease before deleting this unit.',
      );
      return;
    }
    const ok = await openUiConfirm(this.dialog, {
      title: 'Delete unit',
      message: `Delete unit ${unit.unitNumber}? This cannot be undone.`,
      confirmText: 'Delete',
      tone: 'danger',
    });
    if (!ok) return;

    this.api.remove(unit.id).subscribe({
      next: () => {
        this.toast.success('Unit deleted', `Unit ${unit.unitNumber} removed.`);
        this.load();
      },
    });
  }

  formatStatus(status: UnitStatus): string {
    return UNIT_STATUSES.find((s) => s.value === status)?.label ?? status;
  }

  statusTone(status: UnitStatus): 'success' | 'info' | 'warning' | 'neutral' {
    switch (status) {
      case 'OCCUPIED':
        return 'success';
      case 'RESERVED':
        return 'info';
      case 'MAINTENANCE':
        return 'warning';
      case 'VACANT':
      default:
        return 'neutral';
    }
  }

  formatRent(rent: string): string {
    const n = Number(rent);
    if (!Number.isFinite(n)) return rent;
    return new Intl.NumberFormat(undefined, {
      maximumFractionDigits: 2,
      minimumFractionDigits: 0,
    }).format(n);
  }

  formatRoomSpec(unit: UnitDto): string {
    const parts: string[] = [];
    if (unit.bedrooms != null) parts.push(`${unit.bedrooms} bd`);
    if (unit.bathrooms != null) parts.push(`${unit.bathrooms} ba`);
    if (unit.floor != null) parts.push(`Fl ${unit.floor}`);
    return parts.length ? parts.join(' · ') : '—';
  }

  tenantName(unit: UnitDto): string {
    return unit.currentLease?.tenant?.fullName ?? '—';
  }
}
