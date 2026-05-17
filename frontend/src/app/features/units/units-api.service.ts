import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

import { environment } from '../../../environments/environment';
import type { ApiEnvelope } from '../../core/models/api-response.model';
import type { PropertyDto } from '../properties/properties-api.service';

export type UnitStatus = 'VACANT' | 'OCCUPIED' | 'RESERVED' | 'MAINTENANCE';

export const UNIT_STATUSES: readonly { value: UnitStatus; label: string }[] = [
  { value: 'VACANT', label: 'Vacant' },
  { value: 'OCCUPIED', label: 'Occupied' },
  { value: 'RESERVED', label: 'Reserved' },
  { value: 'MAINTENANCE', label: 'Maintenance' },
];

/**
 * Slim shape returned for the lease's tenant on a unit list row. The backend
 * embeds a deeper tenant record but we only render the name here.
 */
export interface UnitTenantRef {
  id: number;
  fullName: string;
  email?: string;
  phone?: string;
}

export interface UnitCurrentLease {
  id: number;
  startDate?: string;
  endDate?: string;
  status?: string;
  tenant?: UnitTenantRef | null;
}

export interface UnitDto {
  id: number;
  propertyId: number;
  property?: PropertyDto | null;
  /** FK — set when the API exposes slot details. */
  propertyUnitSlotId?: number;
  /** Denormalized display label (same as slot label). */
  unitNumber: string;
  floor: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  /** DECIMAL(10,2) — the backend stores and returns it as a string. */
  rentAmount: string;
  status: UnitStatus;
  currentLeaseId: number | null;
  currentLease?: UnitCurrentLease | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface UnitsListResponse {
  statusCode: number;
  message?: string;
  data: UnitDto[];
  total: number;
  page: number;
  limit: number;
}

export interface CreateUnitPayload {
  propertyId: number;
  propertyUnitSlotId: number;
  floor?: number | null;
  bedrooms?: number | null;
  bathrooms?: number | null;
  /** Send as a string — backend's `IsNumberString()` validates it. */
  rentAmount: string;
  status: UnitStatus;
}

export type UpdateUnitPayload = Partial<CreateUnitPayload>;

@Injectable({ providedIn: 'root' })
export class UnitsApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/units`;

  list(
    page = 1,
    limit = 10,
    branchId?: number,
    propertyId?: number,
    status?: UnitStatus,
  ): Observable<UnitsListResponse> {
    let params = new HttpParams()
      .set('page', String(page))
      .set('limit', String(limit));
    if (branchId != null) params = params.set('branchId', String(branchId));
    if (propertyId != null) params = params.set('propertyId', String(propertyId));
    if (status) params = params.set('status', status);
    return this.http.get<UnitsListResponse>(this.base, { params });
  }

  getById(id: number): Observable<UnitDto> {
    return this.http
      .get<ApiEnvelope<UnitDto>>(`${this.base}/${id}`)
      .pipe(map((r) => r.data));
  }

  create(payload: CreateUnitPayload): Observable<UnitDto> {
    return this.http
      .post<ApiEnvelope<UnitDto>>(this.base, payload)
      .pipe(map((r) => r.data));
  }

  update(id: number, payload: UpdateUnitPayload): Observable<UnitDto> {
    return this.http
      .patch<ApiEnvelope<UnitDto>>(`${this.base}/${id}`, payload)
      .pipe(map((r) => r.data));
  }

  remove(id: number): Observable<{ id: number }> {
    return this.http
      .delete<ApiEnvelope<{ id: number }>>(`${this.base}/${id}`)
      .pipe(map((r) => r.data));
  }
}
