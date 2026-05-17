import {
  ChangeDetectionStrategy,
  Component,
  Inject,
  computed,
} from '@angular/core';

import { UiButtonComponent } from '../../ui/button/ui-button.component';
import { UiDialogComponent } from '../../ui/dialog/ui-dialog.component';
import {
  UI_DIALOG_DATA,
  UI_DIALOG_REF,
  type UiDialogRef,
} from '../../ui/dialog/ui-dialog.service';

import type { TenantDto } from './tenants-api.service';
import { TenantDocumentsPanelComponent } from './tenant-documents-panel.component';

export interface TenantDocumentsDialogData {
  tenant: TenantDto;
}

@Component({
  selector: 'app-tenant-documents-dialog',
  standalone: true,
  imports: [UiDialogComponent, UiButtonComponent, TenantDocumentsPanelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-dialog
      [title]="title()"
      subtitle="Upload ID and supporting files without editing tenant details."
      (dismiss)="close()"
    >
      <app-tenant-documents-panel [tenantId]="data.tenant.id" />

      <div dialog-footer style="display:contents;">
        <button ui-button variant="primary" type="button" (click)="close()">
          Done
        </button>
      </div>
    </ui-dialog>
  `,
})
export class TenantDocumentsDialogComponent {
  readonly title = computed(
    () => `Documents — ${this.data.tenant.fullName}`,
  );

  constructor(
    @Inject(UI_DIALOG_DATA) readonly data: TenantDocumentsDialogData,
    @Inject(UI_DIALOG_REF) private readonly dialogRef: UiDialogRef<void | null>,
  ) {}

  close(): void {
    this.dialogRef.close(null);
  }
}
