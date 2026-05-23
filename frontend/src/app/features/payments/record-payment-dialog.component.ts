import {
  ChangeDetectionStrategy,
  Component,
  Inject,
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
import { UiToastService } from '../../ui/toast/ui-toast.service';
import {
  UI_DIALOG_DATA,
  UI_DIALOG_REF,
  type UiDialogRef,
} from '../../ui/dialog/ui-dialog.service';

import {
  PAYMENT_METHODS,
  PaymentsApiService,
  type PaymentDto,
  type PaymentScheduleDto,
} from './payments-api.service';

export interface RecordPaymentDialogData {
  schedule: PaymentScheduleDto;
}

@Component({
  selector: 'app-record-payment-dialog',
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
      title="Record payment"
      [subtitle]="subtitle"
      (dismiss)="ref.close()"
    >
      <form [formGroup]="form" (ngSubmit)="submit()">
        <div class="fields">
          <ui-form-field
            label="Amount"
            for="amount"
            [required]="true"
            [error]="form.controls.amount.touched && form.controls.amount.errors ? 'Enter a valid positive amount' : null"
          >
            <input
              id="amount"
              type="number"
              min="0.01"
              step="0.01"
              formControlName="amount"
              placeholder="0.00"
            />
          </ui-form-field>

          <ui-form-field label="Payment method" for="method" [required]="true">
            <select id="method" formControlName="method">
              @for (m of methods; track m.value) {
                <option [value]="m.value">{{ m.label }}</option>
              }
            </select>
          </ui-form-field>

          <ui-form-field label="Reference / cheque no." for="reference">
            <input id="reference" type="text" formControlName="reference" placeholder="Optional" />
          </ui-form-field>

          <ui-form-field label="Notes" for="notes">
            <input id="notes" type="text" formControlName="notes" placeholder="Optional" />
          </ui-form-field>
        </div>
      </form>

      <div dialog-footer>
        <button ui-button variant="ghost" type="button" (click)="ref.close()" [disabled]="saving()">
          Cancel
        </button>
        <button ui-button variant="primary" type="button" (click)="submit()" [disabled]="saving()">
          @if (saving()) { <ui-spinner [size]="16" /> }
          Record payment
        </button>
      </div>
    </ui-dialog>
  `,
  styles: [`:host { display: block; } .fields { display: flex; flex-direction: column; gap: 1rem; }`],
})
export class RecordPaymentDialogComponent {
  readonly ref = inject<UiDialogRef<PaymentDto>>(UI_DIALOG_REF as never);
  private readonly data = inject<RecordPaymentDialogData>(UI_DIALOG_DATA as never);
  private readonly api = inject(PaymentsApiService);
  private readonly toast = inject(UiToastService);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly methods = PAYMENT_METHODS;
  readonly saving = signal(false);

  readonly schedule = this.data.schedule;
  readonly balance = Number(this.schedule.amountDue) - Number(this.schedule.amountPaid);
  readonly subtitle = `Due ${this.schedule.dueDate} · Balance: ${this.balance.toFixed(2)}`;

  readonly form = this.fb.group({
    amount: [this.balance.toFixed(2), [Validators.required, Validators.min(0.01)]],
    method: ['CASH' as const],
    reference: [''],
    notes: [''],
  });

  submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    this.saving.set(true);
    this.api.recordPayment({
      scheduleId: this.schedule.id,
      amount: String(v.amount),
      method: v.method,
      reference: v.reference || null,
      notes: v.notes || null,
    }).subscribe({
      next: (payment) => {
        this.saving.set(false);
        this.ref.close(payment);
      },
      error: () => this.saving.set(false),
    });
  }
}
