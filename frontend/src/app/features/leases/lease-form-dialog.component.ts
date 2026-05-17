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

import { AuthService } from '../../core/auth/auth.service';
import { UiButtonComponent } from '../../ui/button/ui-button.component';
import { UiDialogComponent } from '../../ui/dialog/ui-dialog.component';
import { UiFormFieldComponent } from '../../ui/form-field/ui-form-field.component';
import { UiSpinnerComponent } from '../../ui/spinner/ui-spinner.component';
import { UiToastService } from '../../ui/toast/ui-toast.service';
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
  LeasesApiService,
  type CreateLeasePayload,
  type LeaseDto,
} from './leases-api.service';
import { TenantsApiService, type TenantDto } from '../tenants/tenants-api.service';
import { UnitsApiService, type UnitDto } from '../units/units-api.service';

export interface LeaseFormDialogData {
  branches?: BranchDto[];
}

@Component({
  selector: 'app-lease-form-dialog',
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
      title="New lease"
      subtitle="Pick a tenant and a vacant unit in the same branch, then set the term and rent."
      (dismiss)="cancel()"
    >
      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <div class="grid">
          @if (canPickBranch()) {
            <ui-form-field
              class="col-2"
              label="Branch"
              [required]="true"
              hint="Tenant and unit must belong to this branch."
            >
              <select
                [value]="branchFilter() ?? ''"
                (change)="onBranchChange($any($event.target).value)"
              >
                <option value="" disabled>Select a branch…</option>
                @for (b of branches(); track b.id) {
                  <option [value]="b.id">{{ b.name }}</option>
                }
              </select>
            </ui-form-field>
          }

          <ui-form-field
            class="col-2"
            label="Tenant"
            [required]="true"
            [error]="fieldError('tenantId')"
            [hint]="tenantHint()"
          >
            <select formControlName="tenantId">
              <option [ngValue]="null" disabled>
                {{ tenantPlaceholder() }}
              </option>
              @for (t of tenants(); track t.id) {
                <option [ngValue]="t.id">{{ t.fullName }} · {{ t.phone }}</option>
              }
            </select>
          </ui-form-field>

          <ui-form-field
            class="col-2"
            label="Unit"
            [required]="true"
            [error]="fieldError('unitId')"
            [hint]="unitHint()"
          >
            <select formControlName="unitId">
              <option [ngValue]="null" disabled>
                {{ unitPlaceholder() }}
              </option>
              @for (u of units(); track u.id) {
                <option [ngValue]="u.id">{{ unitLabel(u) }}</option>
              }
            </select>
          </ui-form-field>

          <ui-form-field
            label="Start date"
            [required]="true"
            [error]="fieldError('startDate')"
          >
            <input type="date" formControlName="startDate" />
          </ui-form-field>

          <ui-form-field
            label="End date"
            [required]="true"
            [error]="fieldError('endDate')"
          >
            <input type="date" formControlName="endDate" />
          </ui-form-field>

          <ui-form-field
            label="Monthly rent"
            [required]="true"
            [error]="fieldError('monthlyRent')"
            hint="Defaults from the unit; adjust if the agreed rent differs."
          >
            <input
              type="number"
              formControlName="monthlyRent"
              min="0"
              step="0.01"
              inputmode="decimal"
            />
          </ui-form-field>

          <ui-form-field
            label="Security deposit"
            [error]="fieldError('deposit')"
            hint="Optional. Sent as 0 when left blank."
          >
            <input
              type="number"
              formControlName="deposit"
              min="0"
              step="0.01"
              inputmode="decimal"
            />
          </ui-form-field>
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
          [disabled]="saving() || form.invalid || !pickersReady()"
        >
          @if (saving()) {
            <ui-spinner [size]="16" />
            Creating…
          } @else {
            Create lease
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
export class LeaseFormDialogComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly leasesApi = inject(LeasesApiService);
  private readonly tenantsApi = inject(TenantsApiService);
  private readonly unitsApi = inject(UnitsApiService);
  private readonly branchesApi = inject(BranchesApiService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(UiToastService);

  readonly saving = signal(false);
  readonly branches = signal<BranchDto[]>([]);
  readonly tenants = signal<TenantDto[]>([]);
  readonly units = signal<UnitDto[]>([]);
  readonly branchFilter = signal<number | null>(null);

  readonly canPickBranch = computed(() => this.auth.isSuperAdmin());

  readonly form = this.fb.group({
    tenantId: this.fb.control<number | null>(null, [Validators.required]),
    unitId: this.fb.control<number | null>(null, [Validators.required]),
    startDate: this.fb.control('', [Validators.required]),
    endDate: this.fb.control('', [Validators.required]),
    monthlyRent: this.fb.control<number | null>(null, [
      Validators.required,
      Validators.min(0),
    ]),
    deposit: this.fb.control<number | null>(null, [Validators.min(0)]),
  });

  constructor(
    @Inject(UI_DIALOG_REF) private readonly dialogRef: UiDialogRef<LeaseDto | null>,
    @Inject(UI_DIALOG_DATA) public readonly data: LeaseFormDialogData,
  ) {
    this.form.controls.unitId.valueChanges.subscribe((id) => {
      if (id == null) return;
      const u = this.units().find((x) => x.id === id);
      if (u?.rentAmount != null) {
        const n = Number(u.rentAmount);
        if (Number.isFinite(n)) {
          this.form.controls.monthlyRent.setValue(n, { emitEvent: false });
        }
      }
    });
  }

  ngOnInit(): void {
    if (this.data.branches?.length) {
      this.branches.set(this.data.branches);
    } else if (this.canPickBranch()) {
      this.branchesApi.listSafe().subscribe({ next: (bs) => this.branches.set(bs) });
    }

    if (!this.canPickBranch()) {
      const bid = this.auth.branchId();
      this.branchFilter.set(bid);
      if (bid != null) this.loadPickers(bid);
    }
  }

  pickersReady(): boolean {
    if (this.canPickBranch()) return this.branchFilter() != null;
    return this.auth.branchId() != null;
  }

  tenantPlaceholder(): string {
    if (!this.pickersReady()) return 'Select a branch first…';
    return this.tenants().length ? 'Select a tenant…' : 'No tenants in this branch';
  }

  unitPlaceholder(): string {
    if (!this.pickersReady()) return 'Select a branch first…';
    return this.units().length ? 'Select a unit…' : 'No vacant units in this branch';
  }

  tenantHint(): string | undefined {
    if (this.canPickBranch() && this.branchFilter() == null) {
      return undefined;
    }
    if (this.tenants().length === 0 && this.pickersReady()) {
      return 'Add a tenant under Tenants for this branch first.';
    }
    return undefined;
  }

  unitHint(): string | undefined {
    if (this.canPickBranch() && this.branchFilter() == null) return undefined;
    if (this.units().length === 0 && this.pickersReady()) {
      return 'Units must be vacant. Create a unit or end an existing lease.';
    }
    return undefined;
  }

  onBranchChange(value: string): void {
    const id = value ? Number(value) : null;
    this.branchFilter.set(id);
    this.form.patchValue({
      tenantId: null,
      unitId: null,
      monthlyRent: null,
    });
    if (id != null) this.loadPickers(id);
    else {
      this.tenants.set([]);
      this.units.set([]);
    }
  }

  private loadPickers(branchId: number): void {
    this.tenantsApi.listSafe(branchId).subscribe({ next: (t) => this.tenants.set(t) });
    this.unitsApi
      .list(1, 100, branchId, undefined, 'VACANT')
      .subscribe({ next: (r) => this.units.set(r.data ?? []) });
  }

  unitLabel(u: UnitDto): string {
    const prop = u.property?.name ?? 'Property';
    return `${prop} · ${u.unitNumber}`;
  }

  fieldError(name: keyof typeof this.form.controls): string | null {
    const c = this.form.controls[name];
    if (!c.touched || c.valid) return null;
    if (c.errors?.['required']) return 'Required.';
    if (c.errors?.['min']) return `Must be ${c.errors['min'].min} or more.`;
    return 'Invalid value.';
  }

  submit(): void {
    if (this.form.invalid || !this.pickersReady()) {
      this.form.markAllAsTouched();
      return;
    }
    const raw = this.form.getRawValue();
    if (
      raw.startDate &&
      raw.endDate &&
      String(raw.startDate) > String(raw.endDate)
    ) {
      this.toast.warning('Dates', 'End date must be on or after the start date.');
      return;
    }
    if (raw.tenantId == null || raw.unitId == null || raw.monthlyRent == null) {
      return;
    }

    this.saving.set(true);
    const deposit =
      raw.deposit != null && Number.isFinite(raw.deposit)
        ? String(raw.deposit)
        : '0';

    const payload: CreateLeasePayload = {
      tenantId: raw.tenantId,
      unitId: raw.unitId,
      startDate: raw.startDate,
      endDate: raw.endDate,
      monthlyRent: String(raw.monthlyRent),
      deposit,
    };

    this.leasesApi.create(payload).subscribe({
      next: (lease) => this.dialogRef.close(lease),
      error: () => this.saving.set(false),
    });
  }

  cancel(): void {
    this.dialogRef.close(null);
  }
}
