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

import { AuthService } from '../../../core/auth/auth.service';
import { UiButtonComponent } from '../../../ui/button/ui-button.component';
import { UiDialogComponent } from '../../../ui/dialog/ui-dialog.component';
import { UiFormFieldComponent } from '../../../ui/form-field/ui-form-field.component';
import { UiSpinnerComponent } from '../../../ui/spinner/ui-spinner.component';
import {
  UI_DIALOG_DATA,
  UI_DIALOG_REF,
  type UiDialogRef,
} from '../../../ui/dialog/ui-dialog.service';
import {
  BranchesApiService,
  type BranchDto,
} from '../../branches/branches-api.service';
import {
  RolesApiService,
  type RoleDto,
  type CreateRolePayload,
  type UpdateRolePayload,
} from './roles-api.service';

export interface RoleFormDialogData {
  role?: RoleDto | null;
}

@Component({
  selector: 'app-role-form-dialog',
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
      [title]="isEdit() ? 'Edit role' : 'Create new role'"
      [subtitle]="
        isEdit()
          ? 'Update role metadata. Permissions are managed on the role detail panel.'
          : 'Define a new role. Assign permissions after creation.'
      "
      (dismiss)="cancel()"
    >
      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <ui-form-field
          label="Name"
          [required]="true"
          [error]="fieldError('name')"
          [hint]="
            data.role?.isSystem
              ? 'Built-in roles cannot be renamed.'
              : undefined
          "
        >
          <input
            type="text"
            formControlName="name"
            placeholder="e.g. Regional Accountant"
            [attr.disabled]="data.role?.isSystem ? '' : null"
          />
        </ui-form-field>

        <ui-form-field
          label="Description"
          hint="Optional. Shown to admins on the role list."
        >
          <input
            type="text"
            formControlName="description"
            placeholder="Short description (optional)"
          />
        </ui-form-field>

        @if (canPickBranch() && !data.role?.isSystem) {
          <ui-form-field
            label="Branch scope"
            hint="Leave empty for a workspace-global role."
          >
            <select formControlName="branchId">
              <option [ngValue]="null">— Global (no branch) —</option>
              @for (b of branches(); track b.id) {
                <option [ngValue]="b.id">{{ b.name }}</option>
              }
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
            {{ isEdit() ? 'Save role' : 'Create role' }}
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
export class RoleFormDialogComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly rolesApi = inject(RolesApiService);
  private readonly branchesApi = inject(BranchesApiService);
  private readonly auth = inject(AuthService);

  readonly saving = signal(false);
  readonly branches = signal<BranchDto[]>([]);

  readonly isEdit = computed(() => this.data.role != null);
  readonly canPickBranch = computed(() => this.auth.isSuperAdmin());

  readonly form = this.fb.group({
    name: this.fb.control('', [
      Validators.required,
      Validators.minLength(2),
      Validators.maxLength(64),
    ]),
    description: this.fb.control(''),
    branchId: this.fb.control<number | null>(null),
  });

  constructor(
    @Inject(UI_DIALOG_REF)
    private readonly dialogRef: UiDialogRef<RoleDto | null>,
    @Inject(UI_DIALOG_DATA) public readonly data: RoleFormDialogData,
  ) {}

  ngOnInit(): void {
    if (this.canPickBranch()) {
      this.branchesApi
        .listSafe()
        .subscribe({ next: (bs) => this.branches.set(bs) });
    }

    if (this.data.role) {
      this.form.patchValue({
        name: this.data.role.name,
        description: this.data.role.description ?? '',
        branchId: this.data.role.branchId,
      });
      if (this.data.role.isSystem) {
        this.form.controls.name.disable();
        this.form.controls.branchId.disable();
      }
    }
  }

  fieldError(name: keyof typeof this.form.controls): string | null {
    const c = this.form.controls[name];
    if (!c.touched || c.valid) return null;
    if (c.errors?.['required']) return 'Required.';
    if (c.errors?.['minlength'])
      return `Min ${c.errors['minlength'].requiredLength} characters.`;
    if (c.errors?.['maxlength'])
      return `Max ${c.errors['maxlength'].requiredLength} characters.`;
    return 'Invalid value.';
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const raw = this.form.getRawValue();

    this.saving.set(true);

    if (this.isEdit() && this.data.role) {
      const payload: UpdateRolePayload = {};
      if (!this.data.role.isSystem) {
        payload.name = raw.name.trim();
        if (this.canPickBranch()) payload.branchId = raw.branchId ?? null;
      }
      payload.description = raw.description?.trim()
        ? raw.description.trim()
        : null;

      this.rolesApi.update(this.data.role.id, payload).subscribe({
        next: (r) => this.dialogRef.close(r),
        error: () => this.saving.set(false),
      });
    } else {
      const payload: CreateRolePayload = {
        name: raw.name.trim(),
        description: raw.description?.trim() || undefined,
        branchId: this.canPickBranch() ? (raw.branchId ?? null) : undefined,
      };
      this.rolesApi.create(payload).subscribe({
        next: (r) => this.dialogRef.close(r),
        error: () => this.saving.set(false),
      });
    }
  }

  cancel(): void {
    this.dialogRef.close(null);
  }
}
