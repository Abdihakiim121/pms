import { CommonModule } from '@angular/common';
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
              [required]="true"
              hint="Optionally narrow the list; all properties load until you pick one."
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
                {{
                  properties().length === 0
                    ? 'No properties available'
                    : 'Select a property…'
                }}
              </option>
              @for (p of properties(); track p.id) {
                <option [ngValue]="p.id">{{ p.name }}</option>
              }
            </select>
          </ui-form-field>

          <ui-form-field
            label="Unit label"
            [required]="true"
            [error]="fieldError('propertyUnitSlotId')"
            hint="Pick a label defined for this property (e.g. A1, B2). Add one below if the list is empty."
          >
            <select formControlName="propertyUnitSlotId">
              <option [ngValue]="null" disabled>
                {{
                  selectableSlots().length === 0
                    ? 'No free labels — add one under this property first'
                    : 'Select a unit label…'
                }}
              </option>
              @for (s of selectableSlots(); track s.id) {
                <option [ngValue]="s.id">{{ s.label }}</option>
              }
            </select>
          </ui-form-field>

          @if (!isEdit()) {
            <ui-form-field
              class="col-2"
              label="New label for this property"
              hint="Creates a slot you can reuse for other units later (same naming you use on doors / leases)."
            >
              <div class="inline-add">
                <input
                  type="text"
                  [value]="quickLabel()"
                  (input)="onQuickLabelInput($event)"
                  placeholder="e.g. A3, B1"
                  autocomplete="off"
                  maxlength="50"
                  [disabled]="form.controls.propertyId.value == null || saving()"
                />
                <button
                  type="button"
                  ui-button
                  variant="secondary"
                  (click)="addQuickSlot()"
                  [disabled]="
                    saving() ||
                    form.controls.propertyId.value == null ||
                    !quickLabel().trim()
                  "
                >
                  Add label
                </button>
              </div>
            </ui-form-field>
          }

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
      .inline-add {
        display: flex;
        gap: 0.5rem;
        flex-wrap: wrap;
        align-items: center;
      }
      .inline-add input {
        flex: 1 1 140px;
        min-width: 0;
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
  readonly quickLabel = signal('');
  /** The branch the property picker is currently filtered to. */
  readonly branchFilter = signal<number | null>(null);

  private propertyIdSub?: Subscription;

  readonly isEdit = computed(() => this.data.unit != null);
  readonly canPickBranch = computed(() => this.auth.isSuperAdmin());

  /** Labels that are free, or the slot already tied to this unit when editing. */
  readonly selectableSlots = computed(() => {
    const all = this.slots();
    const editUnitId = this.data.unit?.id;
    return all.filter(
      (s) =>
        s.isActive &&
        (s.assignedToUnitId == null || s.assignedToUnitId === editUnitId),
    );
  });

  readonly propertyHint = computed(() => {
    if (this.properties().length === 0) {
      return this.canPickBranch()
        ? 'No properties match this filter yet — create one in Properties first.'
        : 'No properties yet — create one in Properties first.';
    }
    if (this.canPickBranch() && this.branchFilter() == null && !this.isEdit()) {
      return 'Pick a branch above to narrow this list to one branch.';
    }
    return undefined;
  });

  readonly form = this.fb.group({
    propertyId: this.fb.control<number | null>(null, [Validators.required]),
    propertyUnitSlotId: this.fb.control<number | null>(null, [Validators.required]),
    status: this.fb.control<UnitStatus>('VACANT', [Validators.required]),
    rentAmount: this.fb.control<number | null>(null, [
      Validators.required,
      Validators.min(0),
    ]),
    floor: this.fb.control<number | null>(null),
    bedrooms: this.fb.control<number | null>(null, [Validators.min(0)]),
    bathrooms: this.fb.control<number | null>(null, [Validators.min(0)]),
  });

  constructor(
    @Inject(UI_DIALOG_REF) private readonly dialogRef: UiDialogRef<UnitDto | null>,
    @Inject(UI_DIALOG_DATA) public readonly data: UnitFormDialogData,
  ) {}

  ngOnInit(): void {
    this.propertyIdSub = this.form.controls.propertyId.valueChanges.subscribe(
      (pid) => {
        if (this.isEdit()) return;
        this.form.controls.propertyUnitSlotId.setValue(null, {
          emitEvent: false,
        });
        this.quickLabel.set('');
        if (pid == null) {
          this.slots.set([]);
          return;
        }
        this.loadSlots(pid);
      },
    );

    if (this.data.branches?.length) {
      this.branches.set(this.data.branches);
    } else if (this.canPickBranch()) {
      this.branchesApi.listSafe().subscribe({
        next: (bs) => this.branches.set(bs),
      });
    }

    if (this.data.unit) {
      this.hydrateFromUnit(this.data.unit);
    } else if (!this.canPickBranch()) {
      // Branch-scoped roles: load properties for their branch (JWT / profile).
      const userBranch = this.auth.branchId();
      this.branchFilter.set(userBranch ?? null);
      this.loadProperties(userBranch ?? undefined);
    } else {
      // Super-admin create: backend returns every branch when branchId is
      // omitted — no need to wait for the branch picker.
      this.loadProperties(undefined);
    }
  }

  ngOnDestroy(): void {
    this.propertyIdSub?.unsubscribe();
  }

  onQuickLabelInput(ev: Event): void {
    const v = (ev.target as HTMLInputElement).value;
    this.quickLabel.set(v);
  }

  addQuickSlot(): void {
    const pid = this.form.getRawValue().propertyId;
    const label = this.quickLabel().trim().slice(0, 50);
    if (pid == null || !label.length || this.saving()) return;
    this.saving.set(true);
    this.slotsApi.create(pid, { label }).subscribe({
      next: (row) => {
        const withAssign: PropertyUnitSlotDto = {
          ...row,
          assignedToUnitId: null,
        };
        this.slots.update((cur) =>
          [...cur, withAssign].sort(
            (a, b) =>
              a.sortOrder - b.sortOrder ||
              a.label.localeCompare(b.label, undefined, {
                sensitivity: 'base',
              }),
          ),
        );
        this.form.controls.propertyUnitSlotId.setValue(row.id);
        this.quickLabel.set('');
        this.saving.set(false);
      },
      error: () => this.saving.set(false),
    });
  }

  private loadSlots(propertyId: number): void {
    this.slotsApi.list(propertyId).subscribe({
      next: (s) => this.slots.set(s),
      error: () => this.slots.set([]),
    });
  }

  /** Editing: lock branch + property and pull all the existing values in. */
  private hydrateFromUnit(u: UnitDto): void {
    const propertyBranchId = u.property?.branchId ?? null;
    this.branchFilter.set(propertyBranchId);

    // Load the property dropdown so the selected ID resolves to a label.
    this.loadProperties(propertyBranchId ?? undefined);
    this.loadSlots(u.propertyId);

    this.form.patchValue({
      propertyId: u.propertyId,
      propertyUnitSlotId: u.propertyUnitSlotId ?? null,
      status: u.status,
      rentAmount: u.rentAmount != null ? Number(u.rentAmount) : null,
      floor: u.floor,
      bedrooms: u.bedrooms,
      bathrooms: u.bathrooms,
    });
    // The backend's PATCH ignores propertyId changes anyway, but disabling
    // both the branch and property selectors mirrors that constraint in UI.
    this.syncPropertyControlState();
  }

  onBranchChange(value: string): void {
    const id = value ? Number(value) : null;
    this.branchFilter.set(id);
    this.form.controls.propertyId.setValue(null);
    this.slots.set([]);
    this.form.controls.propertyUnitSlotId.setValue(null, { emitEvent: false });
    this.quickLabel.set('');
    this.loadProperties(id ?? undefined);
  }

  private loadProperties(branchId?: number): void {
    this.propertiesApi.listSafe(branchId).subscribe({
      next: (ps) => {
        this.properties.set(ps);
        this.syncPropertyControlState();
      },
    });
  }

  /**
   * Only lock `propertyId` in edit mode. Never disable it during create while
   * the list is loading — disabled controls are skipped in `form.valid`, so
   * the Save button could incorrectly enable before a property is chosen.
   */
  private syncPropertyControlState(): void {
    const c = this.form.controls.propertyId;
    if (this.isEdit()) {
      c.disable({ emitEvent: false });
    } else {
      c.enable({ emitEvent: false });
    }
  }

  fieldError(name: keyof typeof this.form.controls): string | null {
    const c = this.form.controls[name];
    if (!c.touched || c.valid) return null;
    if (c.errors?.['required']) return 'Required.';
    if (c.errors?.['min']) return `Must be ${c.errors['min'].min} or more.`;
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
    if (raw.propertyId == null || raw.rentAmount == null) return;

    this.saving.set(true);

    // Backend expects rentAmount as a decimal *string* (IsNumberString).
    // Normalize trailing zeros so 1500 -> "1500" stays valid.
    const rentAmount = String(raw.rentAmount);

    if (raw.propertyUnitSlotId == null) return;

    if (this.isEdit() && this.data.unit) {
      const payload: UpdateUnitPayload = {
        propertyUnitSlotId: raw.propertyUnitSlotId,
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
        propertyId: raw.propertyId,
        propertyUnitSlotId: raw.propertyUnitSlotId,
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
  }

  cancel(): void {
    this.dialogRef.close(null);
  }
}
