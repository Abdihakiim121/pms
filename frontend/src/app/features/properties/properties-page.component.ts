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
  Building,
  Home,
  LucideAngularModule,
  Pencil,
  Plus,
  RotateCw,
  Search,
  Store,
  Tags,
  Trash2,
  Warehouse,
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
  PROPERTY_TYPES,
  PropertiesApiService,
  type PropertyDto,
  type PropertyStatus,
  type PropertyType,
} from './properties-api.service';
import { PropertyFormDialogComponent } from './property-form-dialog.component';
import { PropertyUnitLabelsDialogComponent } from './property-unit-labels-dialog.component';

type StatusFilter = 'all' | PropertyStatus;
type TypeFilter = 'all' | PropertyType;

@Component({
  selector: 'app-properties-page',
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
  templateUrl: './properties-page.component.html',
  styleUrl: './properties-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PropertiesPageComponent implements OnInit {
  private readonly api = inject(PropertiesApiService);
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
  readonly iconHome = Home;
  readonly iconBuilding = Building;
  readonly iconStore = Store;
  readonly iconTags = Tags;
  readonly iconWarehouse = Warehouse;

  readonly typeOptions = PROPERTY_TYPES;

  readonly rows = signal<PropertyDto[]>([]);
  readonly total = signal(0);
  readonly pageIndex = signal(1);
  readonly pageSize = signal(10);
  readonly loading = signal(false);

  readonly branches = signal<BranchDto[]>([]);

  readonly search = this.fb.control('');
  readonly statusFilter = this.fb.control<StatusFilter>('all');
  readonly typeFilter = this.fb.control<TypeFilter>('all');
  readonly branchFilter = this.fb.control<number | 'all'>('all');

  readonly canWrite = computed(() => this.auth.canAccess(['properties:write']));
  readonly canViewUnitLabels = computed(() => this.auth.canAccess(['units:read']));
  readonly showActionsColumn = computed(
    () => this.canWrite() || this.canViewUnitLabels(),
  );
  readonly canPickBranch = computed(() => this.auth.isSuperAdmin());

  readonly filteredRows = computed<PropertyDto[]>(() => {
    const status = this.statusFilter.value;
    const type = this.typeFilter.value;
    return this.rows().filter((p) => {
      if (status !== 'all' && p.status !== status) return false;
      if (type !== 'all' && p.type !== type) return false;
      return true;
    });
  });

  ngOnInit(): void {
    if (this.canPickBranch()) {
      this.branchesApi.listSafe().subscribe({
        next: (bs) => this.branches.set(bs),
      });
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
    if (value === 'all') {
      this.branchFilter.setValue('all');
    } else {
      this.branchFilter.setValue(Number(value));
    }
    this.load(true);
  }

  openUnitLabels(property: PropertyDto): void {
    this.dialog.open(PropertyUnitLabelsDialogComponent, {
      data: { property },
      width: '720px',
    });
  }

  openCreate(): void {
    const ref = this.dialog.open<
      PropertyFormDialogComponent,
      PropertyDto | null
    >(PropertyFormDialogComponent, {
      data: { property: null, branches: this.branches() },
      width: '720px',
    });
    ref.afterClosed$.subscribe((p) => {
      if (p) {
        this.toast.success(
          'Property created',
          `${p.name} has been added. Set up rent amounts on the Units page when ready.`,
        );
        this.load(true);
      }
    });
  }

  openEdit(property: PropertyDto): void {
    const ref = this.dialog.open<
      PropertyFormDialogComponent,
      PropertyDto | null
    >(PropertyFormDialogComponent, {
      data: { property, branches: this.branches() },
      width: '720px',
    });
    ref.afterClosed$.subscribe((p) => {
      if (p) {
        this.toast.success('Property updated', `${p.name} has been saved.`);
        this.load();
      }
    });
  }

  async deleteProperty(property: PropertyDto): Promise<void> {
    const ok = await openUiConfirm(this.dialog, {
      title: 'Delete property',
      message: `Delete ${property.name}? Linked units will lose their parent.`,
      confirmText: 'Delete',
      tone: 'danger',
    });
    if (!ok) return;

    this.api.remove(property.id).subscribe({
      next: () => {
        this.toast.success(
          'Property deleted',
          `${property.name} has been removed.`,
        );
        this.load();
      },
    });
  }

  formatType(type: PropertyType): string {
    return PROPERTY_TYPES.find((t) => t.value === type)?.label ?? type;
  }

  iconForType(type: PropertyType) {
    switch (type) {
      case 'VILLA':
        return this.iconHome;
      case 'COMMERCIAL':
        return this.iconStore;
      case 'OFFICE':
        return this.iconWarehouse;
      case 'APARTMENT':
      default:
        return this.iconBuilding;
    }
  }

  occupancyPct(p: PropertyDto): number {
    const total = p.unitCount ?? 0;
    if (total <= 0) return 0;
    return Math.round(((p.occupiedCount ?? 0) / total) * 100);
  }
}
