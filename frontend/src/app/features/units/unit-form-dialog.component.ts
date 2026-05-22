import {
  ChangeDetectionStrategy,
  Component,
  Inject,
  OnDestroy,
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
  PropertiesApiService,
  type PropertyDto,
} from '../properties/properties-api.service';
import {
  UNIT_STATUSES,
  UnitsApiService,
  type CreateUnitPayload,
  type UnitDto,
  type UnitStatus,
  type UpdateUnitPayload,
} from './units-api.service';
import {
  PropertyUnitSlotsApiService,
  type PropertyUnitSlotDto,
} from './property-unit-slots-api.service';
import { Subscription } from 'rxjs';

export interface UnitFormDialogData {
  unit?: UnitDto | null;
  branches?: BranchDto[];
}

@Component({
  selector: 'app-unit-form-dialog',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    UiDialogComponent,
    UiButtonComponent,
    UiFormFieldComponent,
    UiSpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-dialog
      [title]="isEdit() ? 'Edit unit' : 'Create new unit'"
      [subtitle]="
        isEdit()
          ? 'Update unit details. Existing leases stay attached.'
          : 'Units belong to a property and are what tenants actually rent.'
      "
      (dismiss)="cancel()"
    >
      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <div class="grid">
          @if (canPickBranch()) {
            <ui-form-field
              class="col-2"
              label="Branch"
              hint="Optionally narrow the property list to one branch."
            >
              <select
                [value]="branchFilter() ?? ''"
                (change)="onBranchChange($any($event.target).value)"
                [disabled]="isEdit()"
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
            label="Property"
            [required]="true"
            [error]="fieldError('propertyId')"
            [hint]="propertyHint()"
          >
            <select formControlName="propertyId">
              <option [ngValue]="null" disabled>
                {{ properties().length === 0 ? 'No properties available' : 'Select a property…' }}
              </option>
              @for (p of properties(); track p.id) {
                <option [ngValue]="p.id">{{ p.name }}</option>
              }
            </select>
          </ui-form-field>

          <ui-form-field
            label="Unit"
            [required]="true"
            [error]="fieldError('unitNumber')"
            [hint]="unitNumberHint()"
          >
            <input
              type="text"
              formControlName="unitNumber"
              list="unit-number-suggestions"
              placeholder="e.g. A1, A2, B1"
              autocomplete="off"
              maxlength="50"
            />
            <datalist id="unit-number-suggestions">
              @for (s of selectableSlots(); track s.id) {
                <option [value]="s.label"></option>
              }
            </datalist>
          </ui-form-field>

          <ui-form-field
            label="Status"
            [required]="true"
            [error]="fieldError('status')"
          >
            <select formControlName="status">
              @for (s of statuses; track s.value) {
                <option [ngValue]="s.value">{{ s.label }}</option>
              }
            </select>
          </ui-form-field>

          <ui-form-field
            label="Monthly rent"
            [required]="true"
            [error]="fieldError('rentAmount')"
            hint="Stored as a decimal. Use the smallest unit you bill in."
          >
            <input
              type="number"
              formControlName="rentAmount"
              placeholder="0.00"
              min="0"
              step="0.01"
              autocomplete="off"
              inputmode="decimal"
            />
          </ui-form-field>

          <ui-form-field label="Floor" [error]="fieldError('floor')">
            <input
              type="number"
              formControlName="floor"
              placeholder="e.g. 3"
              autocomplete="off"
              inputmode="numeric"
            />
          </ui-form-field>

          <ui-form-field label="Bedrooms" [error]="fieldError('bedrooms')">
            <input
              type="number"
              formControlName="bedrooms"
              placeholder="e.g. 2"
              min="0"
              autocomplete="off"
              inputmode="numeric"
            />
          </ui-form-field>

          <ui-form-field label="Bathrooms" [error]="fieldError('bathrooms')">
            <input
              type="number"
              formControlName="bathrooms"
              placeholder="e.g. 1"
              min="0"
              autocomplete="off"
              inputmode="numeric"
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
          [disabled]="saving() || form.invalid"
        >
          @if (saving()) {
            <ui-spinner [size]="16" />
            Saving…
          } @else {
            {{ isEdit() ? 'Save changes' : 'Create unit' }}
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
      .col-2 { grid-column: 1 / -1; }
      @media (max-width: 540px) {
        .grid { grid-template-columns: 1fr; }
        .col-2 { grid-column: auto; }
      }
    `,
  ],
})
export class UnitFormDialogComponent implements OnInit, OnDestroy {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly api = inject(UnitsApiService);
  private readonly slotsApi = inject(PropertyUnitSlotsApiService);
  private readonly propertiesApi = inject(PropertiesApiService);
  private readonly branchesApi = inject(BranchesApiService);
  private readonly auth = inject(AuthService);

  readonly statuses = UNIT_STATUSES;

  readonly saving = signal(false);
  readonly branches = signal<BranchDto[]>([]);
  readonly properties = signal<PropertyDto[]>([]);
  readonly slots = signal<PropertyUnitSlotDto[]>([]);
  readonly branchFilter = signal<number | null>(null);

  private propertyIdSub?: Subscription;

  readonly isEdit = computed(() => this.data.unit != null);
  readonly canPickBranch = computed(() => this.auth.isSuperAdmin());

  /** Slots that are free, or already tied to this unit when editing. */
  readonly selectableSlots = computed(() => {
    const editUnitId = this.data.unit?.id;
    return this.slots().filter(
      (s) => s.isActive && (s.assignedToUnitId == null || s.assignedToUnitId === editUnitId),
    );
  });

  readonly propertyHint = computed(() => {
    if (this.properties().length === 0) {
      return this.canPickBranch()
        ? 'No properties match this filter — create one in Properties first.'
        : 'No properties yet — create one in Properties first.';
    }
    if (this.canPickBranch() && this.branchFilter() == null && !this.isEdit()) {
      return 'Pick a branch above to narrow this list.';
    }
    return undefined;
  });

  readonly unitNumberHint = computed(() => {
    const count = this.selectableSlots().length;
    if (count === 0) {
      return 'No units on this property yet — add them from Properties (Units action) or type a name here to create one.';
    }
    return `${count} unit${count === 1 ? '' : 's'} available — pick from suggestions or type a new name.`;
  });

  readonly form = this.fb.group({
    propertyId: this.fb.control<number | null>(null, [Validators.required]),
    unitNumber: this.fb.control('', [Validators.required, Validators.maxLength(50)]),
    status: this.fb.control<UnitStatus>('VACANT', [Validators.required]),
    rentAmount: this.fb.control<number | null>(null, [Validators.required, Validators.min(0)]),
    floor: this.fb.control<number | null>(null),
    bedrooms: this.fb.control<number | null>(null, [Validators.min(0)]),
    bathrooms: this.fb.control<number | null>(null, [Validators.min(0)]),
  });

  constructor(
    @Inject(UI_DIALOG_REF) private readonly dialogRef: UiDialogRef<UnitDto | null>,
    @Inject(UI_DIALOG_DATA) public readonly data: UnitFormDialogData,
  ) {}

  ngOnInit(): void {
    this.propertyIdSub = this.form.controls.propertyId.valueChanges.subscribe((pid) => {
      if (this.isEdit()) return;
      // Clear unit number when user switches properties so stale suggestions don't confuse.
      this.form.controls.unitNumber.setValue('', { emitEvent: false });
      this.slots.set([]);
      if (pid != null) this.loadSlots(pid);
    });

    if (this.data.branches?.length) {
      this.branches.set(this.data.branches);
    } else if (this.canPickBranch()) {
      this.branchesApi.listSafe().subscribe({ next: (bs) => this.branches.set(bs) });
    }

    if (this.data.unit) {
      this.hydrateFromUnit(this.data.unit);
    } else if (!this.canPickBranch()) {
      const userBranch = this.auth.branchId();
      this.branchFilter.set(userBranch ?? null);
      this.loadProperties(userBranch ?? undefined);
    } else {
      this.loadProperties(undefined);
    }
  }

  ngOnDestroy(): void {
    this.propertyIdSub?.unsubscribe();
  }

  onBranchChange(value: string): void {
    const id = value ? Number(value) : null;
    this.branchFilter.set(id);
    this.form.controls.propertyId.setValue(null);
    this.form.controls.unitNumber.setValue('', { emitEvent: false });
    this.slots.set([]);
    this.loadProperties(id ?? undefined);
  }

  private loadProperties(branchId?: number): void {
    this.propertiesApi.listSafe(branchId).subscribe({
      next: (ps) => this.properties.set(ps),
    });
  }

  private loadSlots(propertyId: number): void {
    this.slotsApi.list(propertyId).subscribe({
      next: (s) => this.slots.set(s),
      error: () => this.slots.set([]),
    });
  }

  private hydrateFromUnit(u: UnitDto): void {
    const propertyBranchId = u.property?.branchId ?? null;
    this.branchFilter.set(propertyBranchId);
    this.loadProperties(propertyBranchId ?? undefined);
    this.loadSlots(u.propertyId);
    this.form.patchValue({
      propertyId: u.propertyId,
      unitNumber: u.unitNumber,
      status: u.status,
      rentAmount: u.rentAmount != null ? Number(u.rentAmount) : null,
      floor: u.floor,
      bedrooms: u.bedrooms,
      bathrooms: u.bathrooms,
    });
    this.form.controls.propertyId.disable({ emitEvent: false });
  }

  fieldError(name: keyof typeof this.form.controls): string | null {
    const c = this.form.controls[name];
    if (!c.touched || c.valid) return null;
    if (c.errors?.['required']) return 'Required.';
    if (c.errors?.['min']) return `Must be ${c.errors['min'].min} or more.`;
    if (c.errors?.['minlength']) return `At least ${c.errors['minlength'].requiredLength} characters required.`;
    if (c.errors?.['maxlength']) return `At most ${c.errors['maxlength'].requiredLength} characters allowed.`;
    return 'Invalid value.';
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const raw = this.form.getRawValue();
    if (raw.propertyId == null || raw.rentAmount == null) return;

    const label = raw.unitNumber.trim();
    const propertyId = raw.propertyId;
    const rentAmount = String(raw.rentAmount);
    const editUnitId = this.data.unit?.id;

    // Reuse an existing free slot with the same label, or create one transparently.
    const match = this.slots().find(
      (s) =>
        s.isActive &&
        s.label.toLowerCase() === label.toLowerCase() &&
        (s.assignedToUnitId == null || s.assignedToUnitId === editUnitId),
    );

    this.saving.set(true);

    const save = (slotId: number) => {
      if (this.isEdit() && this.data.unit) {
        const payload: UpdateUnitPayload = {
          propertyUnitSlotId: slotId,
          status: raw.status,
          rentAmount,
          floor: raw.floor,
          bedrooms: raw.bedrooms,
          bathrooms: raw.bathrooms,
        };
        this.api.update(this.data.unit.id, payload).subscribe({
          next: (u) => this.dialogRef.close(u),
          error: () => this.saving.set(false),
        });
      } else {
        const payload: CreateUnitPayload = {
          propertyId,
          propertyUnitSlotId: slotId,
          status: raw.status,
          rentAmount,
          floor: raw.floor,
          bedrooms: raw.bedrooms,
          bathrooms: raw.bathrooms,
        };
        this.api.create(payload).subscribe({
          next: (u) => this.dialogRef.close(u),
          error: () => this.saving.set(false),
        });
      }
    };

    if (match) {
      save(match.id);
    } else {
      this.slotsApi.create(propertyId, { label }).subscribe({
        next: (slot) => save(slot.id),
        error: () => this.saving.set(false),
      });
    }
  }

  cancel(): void {
    this.dialogRef.close(null);
  }
}
