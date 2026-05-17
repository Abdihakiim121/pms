import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  Inject,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';

import { UiButtonComponent } from '../../../ui/button/ui-button.component';
import { UiDialogComponent } from '../../../ui/dialog/ui-dialog.component';
import { UiFormFieldComponent } from '../../../ui/form-field/ui-form-field.component';
import { UiSpinnerComponent } from '../../../ui/spinner/ui-spinner.component';
import {
  UI_DIALOG_DATA,
  UI_DIALOG_REF,
  type UiDialogRef,
} from '../../../ui/dialog/ui-dialog.service';

import type { TenantDocumentTypeDto } from '../../tenants/tenants-api.service';
import {
  TenantDocumentTypesApiService,
  type CreateTenantDocumentTypePayload,
  type UpdateTenantDocumentTypePayload,
} from './tenant-document-types-api.service';

export interface TenantDocumentTypeFormDialogData {
  row?: TenantDocumentTypeDto | null;
}

@Component({
  selector: 'app-tenant-document-type-form-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    UiDialogComponent,
    UiButtonComponent,
    UiFormFieldComponent,
    UiSpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-dialog
      [title]="isEdit() ? 'Edit document type' : 'New document type'"
      [subtitle]="
        isEdit()
          ? 'Update the label or sort order. Codes are used in APIs and uploads.'
          : 'Create a catalog entry (UPPER_SNAKE code) for tenant uploads.'
      "
      (dismiss)="cancel()"
    >
      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <ui-form-field
          label="Code"
          [required]="true"
          [error]="fieldError('code')"
          hint="UPPER_SNAKE_CASE, letters and digits (e.g. NATIONAL_ID)."
        >
          <input
            type="text"
            formControlName="code"
            placeholder="NATIONAL_ID"
            autocomplete="off"
            spellcheck="false"
          />
        </ui-form-field>

        <ui-form-field
          label="Display name"
          [required]="true"
          [error]="fieldError('name')"
        >
          <input
            type="text"
            formControlName="name"
            placeholder="National ID"
            autocomplete="off"
          />
        </ui-form-field>

        <ui-form-field label="Description" [error]="fieldError('description')">
          <textarea
            formControlName="description"
            rows="2"
            placeholder="Optional"
          ></textarea>
        </ui-form-field>

        <div class="row2">
          <ui-form-field label="Sort order" [error]="fieldError('sortOrder')">
            <input type="number" formControlName="sortOrder" />
          </ui-form-field>

          <label class="check">
            <input type="checkbox" formControlName="isActive" />
            <span>Active (shown for new uploads)</span>
          </label>
        </div>
      </form>

      <div dialog-footer style="display:contents;">
        <button
          ui-button
          variant="secondary"
          type="button"
          (click)="cancel()"
          [disabled]="saving()"
        >
          Cancel
        </button>
        <button
          ui-button
          variant="primary"
          type="button"
          (click)="submit()"
          [disabled]="saving() || form.invalid"
        >
          @if (saving()) {
            <ui-spinner [size]="16" />
            Saving…
          } @else {
            {{ isEdit() ? 'Save' : 'Create' }}
          }
        </button>
      </div>
    </ui-dialog>
  `,
  styles: [
    `
      .row2 {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.75rem 1rem;
        align-items: end;
      }
      @media (max-width: 520px) {
        .row2 {
          grid-template-columns: 1fr;
        }
      }
      .check {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        font-size: 0.88rem;
        color: var(--text);
        margin-bottom: 0.25rem;
      }
      .check input {
        width: 1rem;
        height: 1rem;
      }
    `,
  ],
})
export class TenantDocumentTypeFormDialogComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly api = inject(TenantDocumentTypesApiService);

  readonly saving = signal(false);

  readonly isEdit = computed(() => this.data.row != null);

  readonly form = this.fb.group({
    code: this.fb.control('', [
      Validators.required,
      Validators.minLength(2),
      Validators.maxLength(64),
      Validators.pattern(/^[A-Z][A-Z0-9_]*$/),
    ]),
    name: this.fb.control('', [
      Validators.required,
      Validators.minLength(2),
      Validators.maxLength(160),
    ]),
    description: this.fb.control('', [Validators.maxLength(2000)]),
    sortOrder: this.fb.control(0, [Validators.required, Validators.min(0)]),
    isActive: this.fb.control(true),
  });

  constructor(
    @Inject(UI_DIALOG_REF)
    private readonly dialogRef: UiDialogRef<TenantDocumentTypeDto | null>,
    @Inject(UI_DIALOG_DATA) public readonly data: TenantDocumentTypeFormDialogData,
  ) {}

  ngOnInit(): void {
    const row = this.data.row;
    if (row) {
      this.form.patchValue({
        code: row.code,
        name: row.name,
        description: row.description ?? '',
        sortOrder: row.sortOrder,
        isActive: row.isActive,
      });
    }
  }

  fieldError(name: keyof typeof this.form.controls): string | null {
    const c = this.form.controls[name];
    if (!c.touched || c.valid) return null;
    if (c.errors?.['required']) return 'Required.';
    if (c.errors?.['pattern']) {
      return 'Use UPPER_SNAKE_CASE starting with a letter (A–Z).';
    }
    if (c.errors?.['minlength']) {
      return `Must be at least ${c.errors['minlength'].requiredLength} characters.`;
    }
    if (c.errors?.['min']) {
      return `Must be at least ${c.errors['min'].min}.`;
    }
    if (c.errors?.['maxlength']) {
      return `Must be at most ${c.errors['maxlength'].requiredLength} characters.`;
    }
    return 'Invalid value.';
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const raw = this.form.getRawValue();
    const desc = raw.description?.trim();
    const sortOrder = Math.max(0, Math.floor(Number(raw.sortOrder) || 0));
    const code = raw.code.trim().toUpperCase();
    this.saving.set(true);

    if (this.isEdit() && this.data.row) {
      const payload: UpdateTenantDocumentTypePayload = {
        code,
        name: raw.name.trim(),
        description: desc?.length ? desc : null,
        sortOrder,
        isActive: raw.isActive,
      };
      this.api.update(this.data.row.id, payload).subscribe({
        next: (t) => this.dialogRef.close(t),
        error: () => this.saving.set(false),
      });
    } else {
      const payload: CreateTenantDocumentTypePayload = {
        code,
        name: raw.name.trim(),
        description: desc?.length ? desc : null,
        sortOrder,
        isActive: raw.isActive,
      };
      this.api.create(payload).subscribe({
        next: (t) => this.dialogRef.close(t),
        error: () => this.saving.set(false),
      });
    }
  }

  cancel(): void {
    this.dialogRef.close(null);
  }
}
