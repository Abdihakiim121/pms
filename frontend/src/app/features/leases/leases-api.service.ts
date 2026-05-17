import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

import { environment } from '../../../environments/environment';
import type { ApiEnvelope } from '../../core/models/api-response.model';
import type { TenantDto } from '../tenants/tenants-api.service';
import type { UnitDto } from '../units/units-api.service';

export type LeaseStatus = 'ACTIVE' | 'EXPIRED' | 'TERMINATED';

export const LEASE_STATUSES: readonly { value: LeaseStatus; label: string }[] =
  [
    { value: 'ACTIVE', label: 'Active' },
    { value: 'EXPIRED', label: 'Expired' },
    { value: 'TERMINATED', label: 'Terminated' },
  ];

export interface LeaseDto {
  id: number;
  tenantId: number;
  unitId: number;
  startDate: string;
  endDate: string;
  monthlyRent: string;
  deposit: string;
  status: LeaseStatus;
  contractFilePath: string | null;
  tenant?: TenantDto | null;
  unit?: UnitDto | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface LeasesListResponse {
  statusCode: number;
  message?: string;
  data: LeaseDto[];
  total: number;
  page: number;
  limit: number;
}

export interface CreateLeasePayload {
  tenantId: number;
  unitId: number;
  /** YYYY-MM-DD */
  startDate: string;
  endDate: string;
  monthlyRent: string;
  deposit?: string;
  contractFilePath?: string | null;
}

@Injectable({ providedIn: 'root' })
export class LeasesApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/leases`;

  list(
    page = 1,
    limit = 10,
    branchId?: number,
    status?: LeaseStatus,
  ): Observable<LeasesListResponse> {
    let params = new HttpParams()
      .set('page', String(page))
      .set('limit', String(limit));
    if (branchId != null) params = params.set('branchId', String(branchId));
    if (status) params = params.set('status', status);
    return this.http.get<LeasesListResponse>(this.base, { params });
  }

  getById(id: number): Observable<LeaseDto> {
    return this.http
      .get<ApiEnvelope<LeaseDto>>(`${this.base}/${id}`)
      .pipe(map((r) => r.data));
  }

  create(payload: CreateLeasePayload): Observable<LeaseDto> {
    return this.http
      .post<ApiEnvelope<LeaseDto>>(this.base, payload)
      .pipe(map((r) => r.data));
  }

  terminate(id: number): Observable<{ id: number; status: LeaseStatus }> {
    return this.http
      .patch<ApiEnvelope<{ id: number; status: LeaseStatus }>>(
        `${this.base}/${id}/terminate`,
        {},
      )
      .pipe(map((r) => r.data));
  }
}
