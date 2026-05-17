import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import {
  LucideAngularModule,
  Layers,
  Pencil,
  Plus,
  RotateCw,
  Trash2,
} from 'lucide-angular';

import { UiBadgeComponent } from '../../../ui/badge/ui-badge.component';
import { UiButtonComponent } from '../../../ui/button/ui-button.component';
import { UiCardComponent } from '../../../ui/card/ui-card.component';
import { UiEmptyComponent } from '../../../ui/empty/ui-empty.component';
import { UiPageHeaderComponent } from '../../../ui/page-header/ui-page-header.component';
import { UiSkeletonComponent } from '../../../ui/skeleton/ui-skeleton.component';
import { UiDialogService } from '../../../ui/dialog/ui-dialog.service';
import { openUiConfirm } from '../../../ui/dialog/ui-confirm.component';
import { UiToastService } from '../../../ui/toast/ui-toast.service';

import type { TenantDocumentTypeDto } from '../../tenants/tenants-api.service';
import { TenantDocumentTypesApiService } from './tenant-document-types-api.service';
import { TenantDocumentTypeFormDialogComponent } from './tenant-document-type-form-dialog.component';

@Component({
  selector: 'app-tenant-document-types-page',
  standalone: true,
  imports: [
    CommonModule,
    LucideAngularModule,
    UiPageHeaderComponent,
    UiButtonComponent,
    UiCardComponent,
    UiBadgeComponent,
    UiEmptyComponent,
    UiSkeletonComponent,
  ],
  templateUrl: './tenant-document-types-page.component.html',
  styleUrl: './tenant-document-types-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TenantDocumentTypesPageComponent implements OnInit {
  private readonly api = inject(TenantDocumentTypesApiService);
  private readonly dialog = inject(UiDialogService);
  private readonly toast = inject(UiToastService);

  readonly iconLayers = Layers;
  readonly iconPlus = Plus;
  readonly iconEdit = Pencil;
  readonly iconDelete = Trash2;
  readonly iconReload = RotateCw;

  readonly rows = signal<TenantDocumentTypeDto[]>([]);
  readonly loading = signal(false);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.list().subscribe({
      next: (list) => {
        this.rows.set(list);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  openCreate(): void {
    const ref = this.dialog.open<
      TenantDocumentTypeFormDialogComponent,
      TenantDocumentTypeDto | null
    >(TenantDocumentTypeFormDialogComponent, {
      data: { row: null },
      width: '520px',
    });
    ref.afterClosed$.subscribe((row) => {
      if (row) {
        this.toast.success('Document type created', row.name);
        this.load();
      }
    });
  }

  openEdit(row: TenantDocumentTypeDto): void {
    const ref = this.dialog.open<
      TenantDocumentTypeFormDialogComponent,
      TenantDocumentTypeDto | null
    >(TenantDocumentTypeFormDialogComponent, {
      data: { row },
      width: '520px',
    });
    ref.afterClosed$.subscribe((updated) => {
      if (updated) {
        this.toast.success('Document type updated', updated.name);
        this.load();
      }
    });
  }

  async removeRow(row: TenantDocumentTypeDto): Promise<void> {
    const ok = await openUiConfirm(this.dialog, {
      title: 'Delete document type',
      message: `Delete “${row.name}” (${row.code})? This only works if no tenant files use this type.`,
      confirmText: 'Delete',
      tone: 'danger',
    });
    if (!ok) return;
    this.api.remove(row.id).subscribe({
      next: () => {
        this.toast.success('Document type removed', row.name);
        this.load();
      },
    });
  }
}
