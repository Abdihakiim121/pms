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

import { UiButtonComponent } from '../../ui/button/ui-button.component';
import { UiDialogComponent } from '../../ui/dialog/ui-dialog.component';
import { UiFormFieldComponent } from '../../ui/form-field/ui-form-field.component';
import { UiSpinnerComponent } from '../../ui/spinner/ui-spinner.component';
import {
  UI_DIALOG_DATA,
  UI_DIALOG_REF,
  type UiDialogRef,
} from '../../ui/dialog/ui-dialog.service';

import {
  BranchesApiService,
  type BranchDto,
  type CreateBranchPayload,
  type UpdateBranchPayload,
} from './branches-api.service';

export interface BranchFormDialogData {
  branch?: BranchDto | null;
}

@Component({
  selector: 'app-branch-form-dialog',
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
      [title]="isEdit() ? 'Edit branch' : 'Create new branch'"
      [subtitle]="
        isEdit()
          ? 'Update branch details. Changes apply immediately.'
          : 'Branches isolate properties, units, tenants, and ledgers.'
      "
      (dismiss)="cancel()"
    >
      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <ui-form-field
          label="Name"
          [required]="true"
          [error]="fieldError('name')"
        >
          <input
            type="text"
            formControlName="name"
            placeholder="e.g. Westlands HQ"
            autocomplete="off"
          />
        </ui-form-field>

        <ui-form-field
          label="Location"
          [required]="true"
          [error]="fieldError('location')"
          hint="Street address, neighborhood, or city — whatever helps staff identify it."
        >
          <input
            type="text"
            formControlName="location"
            placeholder="e.g. 4th Ave, Westlands, Nairobi"
            autocomplete="off"
          />
        </ui-form-field>

        <ui-form-field
          label="Phone"
          [required]="true"
          [error]="fieldError('phone')"
        >
          <input
            type="tel"
            formControlName="phone"
            placeholder="+254 700 000 000"
            autocomplete="off"
          />
        </ui-form-field>

        @if (isEdit()) {
          <ui-form-field
            label="Status"
            hint="Inactive branches are hidden from operational dropdowns but data is preserved."
          >
            <select formControlName="isActive">
              <option [ngValue]="true">Active</option>
              <option [ngValue]="false">Inactive</option>
            </select>
          </ui-form-field>
        }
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
            {{ isEdit() ? 'Save changes' : 'Create branch' }}
          }
        </button>
      </div>
    </ui-dialog>
  `,
  styles: [
    `
      form {
        display: grid;
        gap: 0.85rem;
      }
    `,
  ],
})
export class BranchFormDialogComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly api = inject(BranchesApiService);

  readonly saving = signal(false);
  readonly isEdit = computed(() => this.data.branch != null);

  readonly form = this.fb.group({
    name: this.fb.control('', [
      Validators.required,
      Validators.minLength(2),
      Validators.maxLength(255),
    ]),
    location: this.fb.control('', [
      Validators.required,
      Validators.minLength(2),
      Validators.maxLength(500),
    ]),
    phone: this.fb.control('', [
      Validators.required,
      Validators.minLength(5),
      Validators.maxLength(50),
    ]),
    isActive: this.fb.control<boolean>(true),
  });

  constructor(
    @Inject(UI_DIALOG_REF) private readonly dialogRef: UiDialogRef<BranchDto | null>,
    @Inject(UI_DIALOG_DATA) public readonly data: BranchFormDialogData,
  ) {}

  ngOnInit(): void {
    if (this.data.branch) {
      const b = this.data.branch;
      this.form.patchValue({
        name: b.name,
        location: b.location,
        phone: b.phone,
        isActive: b.isActive,
      });
    }
  }

  fieldError(name: keyof typeof this.form.controls): string | null {
    const c = this.form.controls[name];
    if (!c.touched || c.valid) return null;
    if (c.errors?.['required']) return 'Required.';
    if (c.errors?.['minlength']) {
      return `Must be at least ${c.errors['minlength'].requiredLength} characters.`;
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
    this.saving.set(true);

    if (this.isEdit() && this.data.branch) {
      const payload: UpdateBranchPayload = {
        name: raw.name.trim(),
        location: raw.location.trim(),
        phone: raw.phone.trim(),
        isActive: raw.isActive,
      };
      this.api.update(this.data.branch.id, payload).subscribe({
        next: (b) => this.dialogRef.close(b),
        error: () => this.saving.set(false),
      });
    } else {
      const payload: CreateBranchPayload = {
        name: raw.name.trim(),
        location: raw.location.trim(),
        phone: raw.phone.trim(),
      };
      this.api.create(payload).subscribe({
        next: (b) => this.dialogRef.close(b),
        error: () => this.saving.set(false),
      });
    }
  }

  cancel(): void {
    this.dialogRef.close(null);
  }
}
