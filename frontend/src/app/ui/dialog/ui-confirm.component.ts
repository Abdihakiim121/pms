import { ChangeDetectionStrategy, Component, Inject } from '@angular/core';
import { LucideAngularModule, AlertTriangle } from 'lucide-angular';
import type { LucideIconData } from '../types';
import { UiButtonComponent } from '../button/ui-button.component';
import { UiDialogComponent } from './ui-dialog.component';
import {
  UI_DIALOG_DATA,
  UI_DIALOG_REF,
  type UiDialogRef,
  UiDialogService,
} from './ui-dialog.service';

export interface UiConfirmData {
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  tone?: 'danger' | 'primary';
  icon?: LucideIconData;
}

@Component({
  selector: 'ui-confirm',
  standalone: true,
  imports: [UiDialogComponent, UiButtonComponent, LucideAngularModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-dialog
      [title]="data.title ?? 'Are you sure?'"
      (dismiss)="cancel()"
    >
      <div class="row">
        <div class="icon" [attr.data-tone]="data.tone ?? 'danger'">
          <lucide-icon [name]="data.icon ?? defaultIcon" size="20" />
        </div>
        <p>{{ data.message }}</p>
      </div>
      <div dialog-footer style="display:contents;">
        <button ui-button variant="secondary" type="button" (click)="cancel()">
          {{ data.cancelText ?? 'Cancel' }}
        </button>
        <button
          ui-button
          [variant]="data.tone === 'primary' ? 'primary' : 'danger'"
          type="button"
          (click)="confirm()"
        >
          {{ data.confirmText ?? 'Confirm' }}
        </button>
      </div>
    </ui-dialog>
  `,
  styles: [
    `
      .row {
        display: flex;
        gap: 0.85rem;
        align-items: flex-start;
      }
      .icon {
        width: 38px;
        height: 38px;
        border-radius: 999px;
        display: grid;
        place-items: center;
        flex-shrink: 0;
      }
      .icon[data-tone='danger'] {
        background: rgba(220, 38, 38, 0.12);
        color: #b91c1c;
      }
      .icon[data-tone='primary'] {
        background: rgba(37, 99, 235, 0.12);
        color: var(--brand-600);
      }
      p {
        margin: 0;
        color: var(--text-muted);
        line-height: 1.5;
      }
    `,
  ],
})
export class UiConfirmComponent {
  readonly defaultIcon = AlertTriangle;

  constructor(
    @Inject(UI_DIALOG_REF) private readonly dialogRef: UiDialogRef<boolean>,
    @Inject(UI_DIALOG_DATA) public readonly data: UiConfirmData,
  ) {}

  confirm(): void {
    this.dialogRef.close(true);
  }
  cancel(): void {
    this.dialogRef.close(false);
  }
}

/** Convenience helper. */
export function openUiConfirm(
  dialog: UiDialogService,
  data: UiConfirmData,
): Promise<boolean> {
  const ref = dialog.open<UiConfirmComponent, boolean, UiConfirmData>(
    UiConfirmComponent,
    { data, width: '440px' },
  );
  return new Promise((resolve) => {
    ref.afterClosed$.subscribe((r) => resolve(!!r));
  });
}
