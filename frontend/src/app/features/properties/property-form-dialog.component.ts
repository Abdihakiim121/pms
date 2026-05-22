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
import { switchMap, of, type Observable } from 'rxjs';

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
import { parseUnitLabels } from '../units/parse-unit-labels';
import { PropertyUnitSlotsApiService } from '../units/property-unit-slots-api.service';
import { UnitLabelsInputComponent } from '../units/unit-labels-input.component';
import {
  PROPERTY_STATUSES,
  PROPERTY_TYPES,
  PropertiesApiService,
  type CreatePropertyPayload,
  type PropertyDto,
  type PropertyStatus,
  type PropertyType,
  type UpdatePropertyPayload,
} from './properties-api.service';

export interface PropertyFormDialogData {
  property?: PropertyDto | null;
  branches?: BranchDto[];
}

@Component({
  selector: 'app-property-form-dialog',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    UiDialogComponent,
    UiButtonComponent,
    UiFormFieldComponent,
    UiSpinnerComponent,
    UnitLabelsInputComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ui-dialog
      [title]="isEdit() ? 'Edit property' : 'Create new property'"
      [subtitle]="
        isEdit()
          ? 'Update property details. Add more unit labels below — existing units and leases stay attached.'
          : 'Set up the building, then list every rentable unit (A1, A2, B1…) in one place.'
      "
      (dismiss)="cancel()"
    >
      <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
        <div class="grid">
          <ui-form-field
            class="col-2"
            label="Name"
            [required]="true"
            [error]="fieldError('name')"
          >
            <input
              type="text"
              formControlName="name"
              placeholder="e.g. Westlands Heights Block A"
              autocomplete="off"
            />
          </ui-form-field>

          <ui-form-field
            class="col-2"
            label="Address"
            [required]="true"
            [error]="fieldError('address')"
          >
            <input
              type="text"
              formControlName="address"
              placeholder="Street address"
              autocomplete="off"
            />
          </ui-form-field>

          @if (canPickBranch() && branches().length > 0) {
            <ui-form-field
              label="Branch"
              [required]="true"
              [error]="fieldError('branchId')"
              hint="Branches isolate ledgers, tenants, and properties."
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
              label="Branch"
              [required]="true"
              [error]="fieldError('branchId')"
              hint="No branches yet — create one first under Branches."
            >
              <input
                type="text"
                disabled
                value="No branches available"
              />
            </ui-form-field>
          }

          <ui-form-field
            label="Type"
            [required]="true"
            [error]="fieldError('type')"
          >
            <select formControlName="type">
              @for (t of types; track t.value) {
                <option [ngValue]="t.value">{{ t.label }}</option>
              }
            </select>
          </ui-form-field>

          <ui-form-field
            label="Status"
            [required]="true"
            [error]="fieldError('status')"
            hint="Inactive properties are hidden from operational dropdowns."
          >
            <select formControlName="status">
              @for (s of statuses; track s.value) {
                <option [ngValue]="s.value">{{ s.label }}</option>
              }
            </select>
          </ui-form-field>

          <ui-form-field
            label="Owner name"
            [required]="true"
            [error]="fieldError('ownerName')"
          >
            <input
              type="text"
              formControlName="ownerName"
              placeholder="Full name"
              autocomplete="off"
            />
          </ui-form-field>

          <ui-form-field
            label="Owner phone"
            [required]="true"
            [error]="fieldError('ownerPhone')"
          >
            <input
              type="tel"
              formControlName="ownerPhone"
              placeholder="+254 700 000 000"
              autocomplete="off"
            />
          </ui-form-field>

          <ui-form-field
            class="col-2"
            label="Description"
            hint="Optional. Visible to staff and on detail pages."
          >
            <textarea
              formControlName="description"
              rows="3"
              placeholder="Notable amenities, parking, neighborhood, etc."
            ></textarea>
          </ui-form-field>

          @if (canManageUnits()) {
            <div class="col-2 units-section">
              <app-unit-labels-input
                formControlName="unitLabels"
                [label]="isEdit() ? 'Add more units' : 'Units'"
                [required]="!isEdit()"
                [hint]="unitLabelsHint()"
                placeholder="A1&#10;A2&#10;B1&#10;B2"
              />
              @if (fieldError('unitLabels')) {
                <p class="field-error" role="alert">{{ fieldError('unitLabels') }}</p>
              }
            </div>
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
          [disabled]="saving() || form.invalid || !hasResolvedBranch()"
        >
          @if (saving()) {
            <ui-spinner [size]="16" />
            Saving…
          } @else {
            {{ isEdit() ? 'Save changes' : 'Create property' }}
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
      textarea {
        resize: vertical;
        min-height: 72px;
      }
      .units-section {
        padding-top: 0.25rem;
        border-top: 1px solid var(--line);
      }
      .field-error {
        margin: 0.35rem 0 0;
        font-size: 0.75rem;
        color: #b91c1c;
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
export class PropertyFormDialogComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly api = inject(PropertiesApiService);
  private readonly slotsApi = inject(PropertyUnitSlotsApiService);
  private readonly branchesApi = inject(BranchesApiService);
  private readonly auth = inject(AuthService);

  readonly types = PROPERTY_TYPES;
  readonly statuses = PROPERTY_STATUSES;

  readonly saving = signal(false);
  readonly branches = signal<BranchDto[]>([]);

  readonly isEdit = computed(() => this.data.property != null);
  readonly canPickBranch = computed(() => this.auth.isSuperAdmin());
  readonly canManageUnits = computed(() => this.auth.canAccess(['units:write']));

  readonly unitLabelsHint = computed(() =>
    this.isEdit()
      ? 'Optional. New labels are added to this property; duplicates are skipped automatically.'
      : 'Required. Enter one unit (A1) or many at once — one per line, comma-separated, or use A1-A4 ranges.',
  );

  readonly form = this.fb.group({
    branchId: this.fb.control<number | null>(null, [Validators.required]),
    name: this.fb.control('', [
      Validators.required,
      Validators.minLength(2),
      Validators.maxLength(255),
    ]),
    address: this.fb.control('', [
      Validators.required,
      Validators.minLength(2),
      Validators.maxLength(500),
    ]),
    ownerName: this.fb.control('', [
      Validators.required,
      Validators.minLength(2),
      Validators.maxLength(255),
    ]),
    ownerPhone: this.fb.control('', [
      Validators.required,
      Validators.minLength(5),
      Validators.maxLength(50),
    ]),
    type: this.fb.control<PropertyType>('APARTMENT', [Validators.required]),
    status: this.fb.control<PropertyStatus>('ACTIVE', [Validators.required]),
    description: this.fb.control(''),
    unitLabels: this.fb.control(''),
  });

  /**
   * For non-super admins, the branch is implicit (locked to their JWT
   * branchId). The submit button must wait until we have a number to
   * send so the backend won't reject the request.
   */
  hasResolvedBranch(): boolean {
    return this.form.controls.branchId.value != null;
  }

  constructor(
    @Inject(UI_DIALOG_REF) private readonly dialogRef: UiDialogRef<PropertyDto | null>,
    @Inject(UI_DIALOG_DATA) public readonly data: PropertyFormDialogData,
  ) {}

  ngOnInit(): void {
    if (this.data.branches?.length) {
      this.branches.set(this.data.branches);
    } else if (this.canPickBranch()) {
      this.branchesApi.listSafe().subscribe({
        next: (bs) => this.branches.set(bs),
      });
    }

    if (this.data.property) {
      const p = this.data.property;
      this.form.patchValue({
        branchId: p.branchId,
        name: p.name,
        address: p.address,
        ownerName: p.ownerName,
        ownerPhone: p.ownerPhone,
        type: p.type,
        status: p.status,
        description: p.description ?? '',
      });
    } else if (!this.canPickBranch()) {
      // Branch admins / property managers are implicitly scoped: pick
      // their own branch from the JWT claims.
      const userBranch = this.auth.branchId();
      if (userBranch != null) {
        this.form.controls.branchId.setValue(userBranch);
      }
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
    const unitLabels = parseUnitLabels(this.form.controls.unitLabels.value);
    if (!this.isEdit() && this.canManageUnits() && unitLabels.length === 0) {
      this.form.controls.unitLabels.setErrors({ required: true });
      this.form.controls.unitLabels.markAsTouched();
    }

    if (this.form.invalid || !this.hasResolvedBranch()) {
      this.form.markAllAsTouched();
      return;
    }
    const raw = this.form.getRawValue();
    const branchId = raw.branchId;
    if (branchId == null) return;

    this.saving.set(true);

    if (this.isEdit() && this.data.property) {
      const payload: UpdatePropertyPayload = {
        name: raw.name.trim(),
        address: raw.address.trim(),
        ownerName: raw.ownerName.trim(),
        ownerPhone: raw.ownerPhone.trim(),
        type: raw.type,
        status: raw.status,
        description: raw.description?.trim() || undefined,
      };
      if (this.canPickBranch()) {
        payload.branchId = branchId;
      }
      this.savePropertyWithUnits(
        this.api.update(this.data.property.id, payload),
        this.data.property.id,
        unitLabels,
      );
    } else {
      const payload: CreatePropertyPayload = {
        branchId,
        name: raw.name.trim(),
        address: raw.address.trim(),
        ownerName: raw.ownerName.trim(),
        ownerPhone: raw.ownerPhone.trim(),
        type: raw.type,
        status: raw.status,
        description: raw.description?.trim() || undefined,
      };
      this.savePropertyWithUnits(
        this.api.create(payload),
        null,
        unitLabels,
      );
    }
  }

  private savePropertyWithUnits(
    propertyRequest$: Observable<PropertyDto>,
    existingPropertyId: number | null,
    unitLabels: string[],
  ): void {
    propertyRequest$
      .pipe(
        switchMap((property) => {
          const propertyId = existingPropertyId ?? property.id;
          if (!this.canManageUnits() || unitLabels.length === 0) {
            return of(property);
          }
          return this.slotsApi.bulk(propertyId, { labels: unitLabels }).pipe(
            switchMap(() => of(property)),
          );
        }),
      )
      .subscribe({
        next: (p) => this.dialogRef.close(p),
        error: () => this.saving.set(false),
      });
  }

  cancel(): void {
    this.dialogRef.close(null);
  }
}
