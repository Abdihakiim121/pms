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
  Building2,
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
import { UiSkeletonComponent } from '../../ui/skeleton/ui-skeleton.component';
import { UiToolbarComponent } from '../../ui/toolbar/ui-toolbar.component';
import { UiDialogService } from '../../ui/dialog/ui-dialog.service';
import { openUiConfirm } from '../../ui/dialog/ui-confirm.component';
import { UiToastService } from '../../ui/toast/ui-toast.service';

import { BranchesApiService, type BranchDto } from './branches-api.service';
import { BranchFormDialogComponent } from './branch-form-dialog.component';

type StatusFilter = 'all' | 'active' | 'inactive';

@Component({
  selector: 'app-branches-page',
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
    UiSkeletonComponent,
    UiToolbarComponent,
  ],
  templateUrl: './branches-page.component.html',
  styleUrl: './branches-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BranchesPageComponent implements OnInit {
  private readonly api = inject(BranchesApiService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly dialog = inject(UiDialogService);
  private readonly toast = inject(UiToastService);
  readonly auth = inject(AuthService);

  readonly iconPlus = Plus;
  readonly iconSearch = Search;
  readonly iconEdit = Pencil;
  readonly iconDelete = Trash2;
  readonly iconBranches = Building2;
  readonly iconReload = RotateCw;

  readonly all = signal<BranchDto[]>([]);
  readonly loading = signal(false);

  readonly search = this.fb.control('');
  readonly searchValue = signal('');
  readonly statusFilter = signal<StatusFilter>('all');

  // Branch CRUD requires the wildcard permission server-side, so any role
  // that holds it can write. We still ask permission.util for `branches:write`
  // (wildcard satisfies it) so the check stays declarative.
  readonly canWrite = computed(() => this.auth.canAccess(['branches:write']));

  readonly rows = computed<BranchDto[]>(() => {
    const q = this.searchValue().trim().toLowerCase();
    const status = this.statusFilter();
    return this.all().filter((b) => {
      if (status === 'active' && !b.isActive) return false;
      if (status === 'inactive' && b.isActive) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.location.toLowerCase().includes(q) ||
        b.phone.toLowerCase().includes(q)
      );
    });
  });

  readonly total = computed(() => this.all().length);
  readonly visible = computed(() => this.rows().length);

  ngOnInit(): void {
    this.search.valueChanges.subscribe((v) => this.searchValue.set(v ?? ''));
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.list().subscribe({
      next: (rs) => {
        this.all.set(rs);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  onStatusChange(value: string): void {
    this.statusFilter.set(value as StatusFilter);
  }

  openCreate(): void {
    const ref = this.dialog.open<BranchFormDialogComponent, BranchDto | null>(
      BranchFormDialogComponent,
      { data: { branch: null }, width: '560px' },
    );
    ref.afterClosed$.subscribe((b) => {
      if (b) {
        this.toast.success('Branch created', `${b.name} is now available.`);
        this.all.update((list) => this.sortByName([...list, b]));
      }
    });
  }

  openEdit(branch: BranchDto): void {
    const ref = this.dialog.open<BranchFormDialogComponent, BranchDto | null>(
      BranchFormDialogComponent,
      { data: { branch }, width: '560px' },
    );
    ref.afterClosed$.subscribe((b) => {
      if (b) {
        this.toast.success('Branch updated', `${b.name} has been saved.`);
        this.all.update((list) =>
          this.sortByName(list.map((x) => (x.id === b.id ? b : x))),
        );
      }
    });
  }

  async deleteBranch(branch: BranchDto): Promise<void> {
    const ok = await openUiConfirm(this.dialog, {
      title: 'Delete branch',
      message: `Delete ${branch.name}? Properties, units, and tenants tied to this branch will be left orphaned.`,
      confirmText: 'Delete',
      tone: 'danger',
    });
    if (!ok) return;

    this.api.remove(branch.id).subscribe({
      next: () => {
        this.toast.success('Branch deleted', `${branch.name} has been removed.`);
        this.all.update((list) => list.filter((x) => x.id !== branch.id));
      },
    });
  }

  private sortByName(list: BranchDto[]): BranchDto[] {
    return [...list].sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
    );
  }
}
