import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, type Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import type { ApiEnvelope, PagedResponse } from '../../core/models/api-response.model';
import type { TenantDto } from '../tenants/tenants-api.service';
import type { UnitDto } from '../units/units-api.service';

export type PaymentMethod = 'CASH' | 'BANK_TRANSFER' | 'CHEQUE' | 'MOBILE_MONEY' | 'OTHER';
export type PaymentScheduleStatus = 'PENDING' | 'PARTIAL' | 'PAID' | 'OVERDUE' | 'WAIVED';

export const PAYMENT_METHODS: readonly { value: PaymentMethod; label: string }[] = [
  { value: 'CASH', label: 'Cash' },
  { value: 'BANK_TRANSFER', label: 'Bank transfer' },
  { value: 'CHEQUE', label: 'Cheque' },
  { value: 'MOBILE_MONEY', label: 'Mobile money' },
  { value: 'OTHER', label: 'Other' },
];

export interface PaymentScheduleDto {
  id: number;
  leaseId: number;
  dueDate: string;
  amountDue: string;
  amountPaid: string;
  status: PaymentScheduleStatus;
  lease?: {
    id: number;
    tenant?: TenantDto | null;
    unit?: UnitDto | null;
  } | null;
  tenant?: TenantDto | null;
  unitNumber?: string;
  propertyName?: string;
  balance?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface PaymentDto {
  id: number;
  scheduleId: number;
  amount: string;
  method: PaymentMethod;
  reference: string | null;
  receiptNumber: string;
  notes: string | null;
  recordedById: number | null;
  paidAt: string;
}

export interface RecordPaymentPayload {
  scheduleId: number;
  amount: string;
  method: PaymentMethod;
  reference?: string | null;
  notes?: string | null;
  /** ISO 8601 datetime override — defaults to now on the server. */
  paidAt?: string;
}

export interface ListSchedulesQuery {
  page?: number;
  limit?: number;
  branchId?: number;
  tenantId?: number;
  status?: PaymentScheduleStatus;
  /** yyyy-MM format to filter by due month. */
  month?: string;
}

@Injectable({ providedIn: 'root' })
export class PaymentsApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/payments`;

  /** Paginated payment schedules with tenant / unit context. */
  listSchedules(query: ListSchedulesQuery = {}): Observable<PagedResponse<PaymentScheduleDto>> {
    let params = new HttpParams()
      .set('page', String(query.page ?? 1))
      .set('limit', String(query.limit ?? 20));
    if (query.branchId != null) params = params.set('branchId', String(query.branchId));
    if (query.tenantId != null) params = params.set('tenantId', String(query.tenantId));
    if (query.status) params = params.set('status', query.status);
    if (query.month?.trim()) params = params.set('month', query.month.trim());
    return this.http.get<PagedResponse<PaymentScheduleDto>>(this.base, { params });
  }

  /** All OVERDUE schedules accessible to the current user. */
  listOverdue(branchId?: number): Observable<PaymentScheduleDto[]> {
    let params = new HttpParams();
    if (branchId != null) params = params.set('branchId', String(branchId));
    return this.http
      .get<ApiEnvelope<PaymentScheduleDto[]>>(`${this.base}/overdue`, { params })
      .pipe(map((r) => r.data ?? []));
  }

  /** Record a (partial or full) payment against a schedule. */
  recordPayment(payload: RecordPaymentPayload): Observable<PaymentDto> {
    return this.http
      .post<ApiEnvelope<PaymentDto>>(this.base, payload)
      .pipe(map((r) => r.data));
  }

  /** Download a PDF receipt for a specific payment. Returns a Blob. */
  downloadReceipt(paymentId: number): Observable<Blob> {
    return this.http.get(`${this.base}/${paymentId}/receipt`, {
      responseType: 'blob',
    });
  }
}
