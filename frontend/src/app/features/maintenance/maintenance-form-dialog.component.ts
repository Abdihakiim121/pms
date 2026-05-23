import {
  ChangeDetectionStrategy,
  Component,
  Inject,
  OnInit,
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

import { UnitsApiService, type UnitDto } from '../units/units-api.service';
import {
  MaintenanceApiService,
  MAINTENANCE_STATUSES,
  type MaintenanceRequestDto,
  type MaintenanceStatus,
} from './maintenance-api.service';

export interface MaintenanceFormDialogData {
  /** Provide to open the form in edit mode. */
  request?: MaintenanceRequestDto;
}

@Component({
  selector: 'app-maintenance-form-dialog',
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
      [title]="isEdit ? 'Edit request' : 'New maintenance request'"
      (dismiss)="ref.close()"
    >
      <form [formGroup]="form" (ngSubmit)="submit()">
        <div class="fields">
          @if (!isEdit) {
            <ui-form-field
              label="Unit"
              for="unitId"
              [required]="true"
              [error]="form.controls.unitId.touched && form.controls.unitId.errors ? 'Select a unit' : null"
            >
              <select id="unitId" formControlName="unitId">
                <option value="">— select unit —</option>
                @for (u of units(); track u.id) {
                  <option [value]="u.id">{{ u.unitNumber }}</option>
                }
              </select>
            </ui-form-field>
          }

          <ui-form-field
            label="Title"
            for="title"
            [required]="true"
            [error]="form.controls.title.touched && form.controls.title.errors ? 'Required' : null"
          >
            <input id="title" type="text" formControlName="title" placeholder="e.g. Broken pipe in bathroom" />
          </ui-form-field>

          <ui-form-field label="Description" for="description" [required]="true"
            [error]="form.controls.description.touched && form.controls.description.errors ? 'Required' : null">
            <textarea id="description" formControlName="description" rows="3" placeholder="Describe the issue…"></textarea>
          </ui-form-field>

          @if (isEdit) {
            <ui-form-field label="Status" for="status">
              <select id="status" formControlName="status">
                @for (s of statuses; track s.value) {
                  <option [value]="s.value">{{ s.label }}</option>
                }
              </select>
            </ui-form-field>

            <ui-form-field label="Cost" for="cost">
              <input id="cost" type="number" min="0" step="0.01" formControlName="cost" placeholder="0.00" />
            </ui-form-field>
          }
        </div>
      </form>

      <div dialog-footer>
        <button ui-button variant="ghost" type="button" (click)="ref.close()" [disabled]="saving()">
          Cancel
        </button>
        <button ui-button variant="primary" type="button" (click)="submit()" [disabled]="saving()">
          @if (saving()) { <ui-spinner [size]="16" /> }
          {{ isEdit ? 'Save changes' : 'Create request' }}
        </button>
      </div>
    </ui-dialog>
  `,
  styles: [`:host { display: block; } .fields { display: flex; flex-direction: column; gap: 1rem; }`],
})
export class MaintenanceFormDialogComponent implements OnInit {
  readonly ref = inject<UiDialogRef<MaintenanceRequestDto>>(UI_DIALOG_REF as never);
  private readonly data = inject<MaintenanceFormDialogData>(UI_DIALOG_DATA as never);
  private readonly api = inject(MaintenanceApiService);
  private readonly unitsApi = inject(UnitsApiService);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly statuses = MAINTENANCE_STATUSES;
  readonly saving = signal(false);
  readonly units = signal<UnitDto[]>([]);

  readonly isEdit = !!this.data?.request;

  readonly form = this.fb.group({
    unitId: [this.data?.request?.unitId ?? ('' as unknown as number), this.isEdit ? [] : [Validators.required]],
    title: [this.data?.request?.title ?? '', [Validators.required]],
    description: [this.data?.request?.description ?? '', [Validators.required]],
    status: [this.data?.request?.status ?? ('PENDING' as MaintenanceStatus)],
    cost: [this.data?.request?.cost ?? ''],
  });

  ngOnInit(): void {
    if (!this.isEdit) {
      this.unitsApi.list(1, 100).subscribe({ next: (r) => this.units.set(r.data) });
    }
  }

  submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    this.saving.set(true);

    const obs = this.isEdit
      ? this.api.update(this.data.request!.id, {
          status: v.status,
          title: v.title,
          description: v.description,
          cost: v.cost || null,
        })
      : this.api.create({
          unitId: Number(v.unitId),
          title: v.title,
          description: v.description,
        });

    obs.subscribe({
      next: (result) => {
        this.saving.set(false);
        this.ref.close(result);
      },
      error: () => this.saving.set(false),
    });
  }
}
