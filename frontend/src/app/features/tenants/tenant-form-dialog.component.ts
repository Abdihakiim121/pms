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
  type AbstractControl,
  type ValidationErrors,
} from '@angular/forms';

import { AuthService } from '../../core/auth/auth.service';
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
} from '../branches/branches-api.service';
import {
  TenantsApiService,
  type CreateTenantPayload,
  type TenantDto,
  type UpdateTenantPayload,
} from './tenants-api.service';
import { TenantDocumentsPanelComponent } from './tenant-documents-panel.component';

function optionalEmail(c: AbstractControl): ValidationErrors | null {
  const v = (c.value ?? '').toString().trim();
  if (!v) return null;
  return Validators.email(c);
}

export interface TenantFormDialogData {
  tenant?: TenantDto | null;
  branches?: BranchDto[];
}

@Component({
  selector: 'app-tenant-form-dialog',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    UiDialogComponent,
    UiButtonComponent,
    UiFormFieldComponent,
    UiSpinnerComponent,
    TenantDocumentsPanelComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-dialog
      [title]="isEdit() ? 'Edit tenant' : 'Add tenant'"
      [subtitle]="
        isEdit()
          ? 'Update contact details. Existing leases stay linked.'
          : 'Tenants belong to a branch; leases connect them to units.'
      "
      (dismiss)="cancel()"
    >
      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <div class="grid">
          @if (canPickBranch() && branches().length > 0) {
            <ui-form-field
              class="col-2"
              label="Branch"
              [required]="true"
              [error]="fieldError('branchId')"
            >
              <select formControlName="branchId">
                <option [ngValue]="null" disabled>Select a branch…</option>
                @for (b of branches(); track b.id) {
                  <option [ngValue]="b.id">{{ b.name }}</option>
                }
              </select>
            </ui-form-field>
          } @else if (canPickBranch()) {
            <ui-form-field
              class="col-2"
              label="Branch"
              [required]="true"
              hint="Create a branch first under Branches."
            >
              <input type="text" disabled value="No branches available" />
            </ui-form-field>
          }

          <ui-form-field
            class="col-2"
            label="Full name"
            [required]="true"
            [error]="fieldError('fullName')"
          >
            <input
              type="text"
              formControlName="fullName"
              placeholder="Legal name as on the lease"
              autocomplete="name"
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
              autocomplete="tel"
            />
          </ui-form-field>

          <ui-form-field label="Email" [error]="fieldError('email')">
            <input
              type="email"
              formControlName="email"
              placeholder="Optional"
              autocomplete="email"
            />
          </ui-form-field>

          <ui-form-field label="National ID" [error]="fieldError('nationalId')">
            <input
              type="text"
              formControlName="nationalId"
              placeholder="Optional"
              autocomplete="off"
            />
          </ui-form-field>

          <ui-form-field
            label="Emergency contact"
            [error]="fieldError('emergencyContact')"
          >
            <input
              type="text"
              formControlName="emergencyContact"
              placeholder="Name"
              autocomplete="off"
            />
          </ui-form-field>

          <ui-form-field
            label="Emergency phone"
            [error]="fieldError('emergencyPhone')"
          >
            <input
              type="tel"
              formControlName="emergencyPhone"
              placeholder="Optional"
              autocomplete="tel"
            />
          </ui-form-field>
        </div>
      </form>

      @if (isEdit() && data.tenant) {
        <app-tenant-documents-panel
          [tenantId]="data.tenant.id"
          [parentBusy]="saving()"
        />
      }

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
          [disabled]="saving() || form.invalid || !hasResolvedBranch()"
        >
          @if (saving()) {
            <ui-spinner [size]="16" />
            Saving…
          } @else {
            {{ isEdit() ? 'Save changes' : 'Create tenant' }}
          }
        </button>
      </div>
    </ui-dialog>
  `,
  styles: [
    `
      .grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.85rem 1rem;
      }
      .col-2 {
        grid-column: 1 / -1;
      }
      @media (max-width: 540px) {
        .grid {
          grid-template-columns: 1fr;
        }
        .col-2 {
          grid-column: auto;
        }
      }
    `,
  ],
})
export class TenantFormDialogComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly api = inject(TenantsApiService);
  private readonly branchesApi = inject(BranchesApiService);
  private readonly auth = inject(AuthService);

  readonly saving = signal(false);
  readonly branches = signal<BranchDto[]>([]);

  readonly isEdit = computed(() => this.data.tenant != null);
  readonly canPickBranch = computed(() => this.auth.isSuperAdmin());

  readonly form = this.fb.group({
    branchId: this.fb.control<number | null>(null, [Validators.required]),
    fullName: this.fb.control('', [
      Validators.required,
      Validators.minLength(2),
      Validators.maxLength(255),
    ]),
    phone: this.fb.control('', [
      Validators.required,
      Validators.minLength(5),
      Validators.maxLength(50),
    ]),
    email: this.fb.control('', [optionalEmail, Validators.maxLength(255)]),
    nationalId: this.fb.control('', [Validators.maxLength(100)]),
    emergencyContact: this.fb.control('', [Validators.maxLength(255)]),
    emergencyPhone: this.fb.control('', [Validators.maxLength(50)]),
  });

  constructor(
    @Inject(UI_DIALOG_REF) private readonly dialogRef: UiDialogRef<TenantDto | null>,
    @Inject(UI_DIALOG_DATA) public readonly data: TenantFormDialogData,
  ) {}

  hasResolvedBranch(): boolean {
    return this.form.controls.branchId.value != null;
  }

  ngOnInit(): void {
    if (this.data.branches?.length) {
      this.branches.set(this.data.branches);
    } else if (this.canPickBranch()) {
      this.branchesApi.listSafe().subscribe({ next: (bs) => this.branches.set(bs) });
    }

    if (this.data.tenant) {
      const t = this.data.tenant;
      this.form.patchValue({
        branchId: t.branchId,
        fullName: t.fullName,
        phone: t.phone,
        email: t.email ?? '',
        nationalId: t.nationalId ?? '',
        emergencyContact: t.emergencyContact ?? '',
        emergencyPhone: t.emergencyPhone ?? '',
      });
    } else if (!this.canPickBranch()) {
      const bid = this.auth.branchId();
      if (bid != null) this.form.controls.branchId.setValue(bid);
    }
  }

  fieldError(name: keyof typeof this.form.controls): string | null {
    const c = this.form.controls[name];
    if (!c.touched || c.valid) return null;
    if (c.errors?.['required']) return 'Required.';
    if (c.errors?.['email']) return 'Enter a valid email.';
    if (c.errors?.['minlength']) {
      return `Must be at least ${c.errors['minlength'].requiredLength} characters.`;
    }
    if (c.errors?.['maxlength']) {
      return `Must be at most ${c.errors['maxlength'].requiredLength} characters.`;
    }
    return 'Invalid value.';
  }

  submit(): void {
    if (this.form.invalid || !this.hasResolvedBranch()) {
      this.form.markAllAsTouched();
      return;
    }
    const raw = this.form.getRawValue();
    const branchId = raw.branchId;
    if (branchId == null) return;

    const trimOrUndef = (s: string) => {
      const t = s.trim();
      return t.length ? t : undefined;
    };

    this.saving.set(true);

    if (this.isEdit() && this.data.tenant) {
      const payload: UpdateTenantPayload = {
        fullName: raw.fullName.trim(),
        phone: raw.phone.trim(),
        email: trimOrUndef(raw.email ?? '') ?? null,
        nationalId: trimOrUndef(raw.nationalId ?? '') ?? null,
        emergencyContact: trimOrUndef(raw.emergencyContact ?? '') ?? null,
        emergencyPhone: trimOrUndef(raw.emergencyPhone ?? '') ?? null,
      };
      if (this.canPickBranch()) payload.branchId = branchId;
      this.api.update(this.data.tenant.id, payload).subscribe({
        next: (t) => this.dialogRef.close(t),
        error: () => this.saving.set(false),
      });
    } else {
      const payload: CreateTenantPayload = {
        branchId,
        fullName: raw.fullName.trim(),
        phone: raw.phone.trim(),
        email: trimOrUndef(raw.email ?? '') ?? null,
        nationalId: trimOrUndef(raw.nationalId ?? '') ?? null,
        emergencyContact: trimOrUndef(raw.emergencyContact ?? '') ?? null,
        emergencyPhone: trimOrUndef(raw.emergencyPhone ?? '') ?? null,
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
