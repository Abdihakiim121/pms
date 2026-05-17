import {
  ChangeDetectionStrategy,
  Component,
  Inject,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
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
import { RolesApiService, type RoleDto } from '../management/roles/roles-api.service';
import {
  BranchesApiService,
  type BranchDto,
} from '../branches/branches-api.service';
import type { AuthUserSummary } from '../../core/models/auth-user.model';
import {
  UsersApiService,
  type CreateUserPayload,
  type UpdateUserPayload,
} from './users-api.service';

export interface UserFormDialogData {
  user?: AuthUserSummary | null;
}

@Component({
  selector: 'app-user-form-dialog',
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
      [title]="isEdit() ? 'Edit user' : 'Invite new user'"
      [subtitle]="isEdit() ? 'Update profile, role, and access.' : 'Create a workspace account and assign access.'"
      (dismiss)="cancel()"
    >
      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <div class="grid">
          <ui-form-field
            label="Full name"
            [required]="true"
            [error]="fieldError('fullName')"
          >
            <input type="text" formControlName="fullName" placeholder="Jane Doe" />
          </ui-form-field>

          <ui-form-field
            label="Email"
            [required]="true"
            [error]="fieldError('email')"
          >
            <input
              type="email"
              formControlName="email"
              placeholder="jane@example.com"
              autocomplete="off"
            />
          </ui-form-field>

          <ui-form-field
            label="Role"
            [required]="true"
            [error]="fieldError('roleId')"
          >
            <select formControlName="roleId">
              <option [ngValue]="null" disabled>Select a role…</option>
              @for (r of roles(); track r.id) {
                <option [ngValue]="r.id">
                  {{ r.name }}{{ r.isSystem ? ' · built-in' : '' }}
                </option>
              }
            </select>
          </ui-form-field>

          @if (canPickBranch()) {
            <ui-form-field
              label="Branch"
              [hint]="'Leave blank for super-admin (global) accounts.'"
            >
              <select formControlName="branchId">
                <option [ngValue]="null">— No branch (global) —</option>
                @for (b of branches(); track b.id) {
                  <option [ngValue]="b.id">{{ b.name }}</option>
                }
              </select>
            </ui-form-field>
          }

          <ui-form-field
            [label]="isEdit() ? 'New password (optional)' : 'Password'"
            [required]="!isEdit()"
            [error]="fieldError('password')"
            [hint]="isEdit() ? 'Leave blank to keep the current password.' : 'Minimum 8 characters.'"
          >
            <input
              type="password"
              formControlName="password"
              [placeholder]="isEdit() ? '••••••••' : 'At least 8 characters'"
              autocomplete="new-password"
            />
          </ui-form-field>

          @if (isEdit()) {
            <ui-form-field
              label="Status"
              hint="Inactive users cannot sign in."
            >
              <select formControlName="isActive">
                <option [ngValue]="true">Active</option>
                <option [ngValue]="false">Inactive</option>
              </select>
            </ui-form-field>
          }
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
            {{ isEdit() ? 'Save changes' : 'Create user' }}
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
      @media (max-width: 540px) {
        .grid {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class UserFormDialogComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly usersApi = inject(UsersApiService);
  private readonly rolesApi = inject(RolesApiService);
  private readonly branchesApi = inject(BranchesApiService);
  private readonly auth = inject(AuthService);

  readonly roles = signal<RoleDto[]>([]);
  readonly branches = signal<BranchDto[]>([]);
  readonly saving = signal(false);

  readonly isEdit = computed(() => this.data.user != null);
  readonly canPickBranch = computed(() => this.auth.isSuperAdmin());

  readonly form = this.fb.group({
    fullName: this.fb.control('', [Validators.required, Validators.minLength(2)]),
    email: this.fb.control('', [Validators.required, Validators.email]),
    password: this.fb.control('', [Validators.minLength(8)]),
    roleId: this.fb.control<number | null>(null, [Validators.required]),
    branchId: this.fb.control<number | null>(null),
    isActive: this.fb.control<boolean>(true),
  });

  constructor(
    @Inject(UI_DIALOG_REF) private readonly dialogRef: UiDialogRef<AuthUserSummary | null>,
    @Inject(UI_DIALOG_DATA) public readonly data: UserFormDialogData,
  ) {}

  ngOnInit(): void {
    this.rolesApi.list().subscribe({ next: (rs) => this.roles.set(rs) });
    if (this.canPickBranch()) {
      this.branchesApi.listSafe().subscribe({ next: (bs) => this.branches.set(bs) });
    }

    if (this.isEdit() && this.data.user) {
      const u = this.data.user;
      this.form.patchValue({
        fullName: u.fullName,
        email: u.email,
        roleId: u.roleId ?? null,
        branchId: u.branchId ?? null,
        isActive: u.isActive !== false,
      });
      this.form.controls.password.clearValidators();
      this.form.controls.password.addValidators([Validators.minLength(8)]);
      this.form.controls.password.updateValueAndValidity();
    } else {
      this.form.controls.password.setValidators([
        Validators.required,
        Validators.minLength(8),
      ]);
      this.form.controls.password.updateValueAndValidity();
    }
  }

  fieldError(name: keyof typeof this.form.controls): string | null {
    const c = this.form.controls[name];
    if (!c.touched || c.valid) return null;
    if (c.errors?.['required']) return 'Required.';
    if (c.errors?.['email']) return 'Enter a valid email.';
    if (c.errors?.['minlength']) {
      const req = c.errors['minlength'].requiredLength;
      return `Must be at least ${req} characters.`;
    }
    return 'Invalid value.';
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const baseRole = this.roles().find((r) => r.id === raw.roleId);

    if (this.isEdit() && this.data.user) {
      const payload: UpdateUserPayload = {
        fullName: raw.fullName.trim(),
        email: raw.email.trim().toLowerCase(),
        roleId: raw.roleId ?? undefined,
        isActive: raw.isActive,
      };
      if (this.canPickBranch()) payload.branchId = raw.branchId ?? null;
      if (raw.password) payload.password = raw.password;
      if (baseRole?.isSystem) payload.role = baseRole.name.toLowerCase();

      this.run(this.usersApi.update(this.data.user.id, payload));
    } else {
      const payload: CreateUserPayload = {
        fullName: raw.fullName.trim(),
        email: raw.email.trim().toLowerCase(),
        password: raw.password,
        roleId: raw.roleId ?? undefined,
      };
      if (this.canPickBranch()) payload.branchId = raw.branchId ?? null;
      if (baseRole?.isSystem) payload.role = baseRole.name.toLowerCase();

      this.run(this.usersApi.create(payload));
    }
  }

  cancel(): void {
    this.dialogRef.close(null);
  }

  private run(
    obs: import('rxjs').Observable<AuthUserSummary>,
  ): void {
    this.saving.set(true);
    obs.subscribe({
      next: (u) => this.dialogRef.close(u),
      error: () => this.saving.set(false),
    });
  }
}
