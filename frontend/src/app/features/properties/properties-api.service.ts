import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, of, type Observable } from 'rxjs';
import { map } from 'rxjs/operators';

import { environment } from '../../../environments/environment';
import type { ApiEnvelope } from '../../core/models/api-response.model';
import type { BranchDto } from '../branches/branches-api.service';
import { skipErrorToast } from '../../core/http/http-context.tokens';

export type PropertyType = 'APARTMENT' | 'VILLA' | 'COMMERCIAL' | 'OFFICE';
export type PropertyStatus = 'ACTIVE' | 'INACTIVE';

export const PROPERTY_TYPES: readonly { value: PropertyType; label: string }[] =
  [
    { value: 'APARTMENT', label: 'Apartment' },
    { value: 'VILLA', label: 'Villa' },
    { value: 'COMMERCIAL', label: 'Commercial' },
    { value: 'OFFICE', label: 'Office' },
  ];

export const PROPERTY_STATUSES: readonly {
  value: PropertyStatus;
  label: string;
}[] = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Inactive' },
];

export interface PropertyDto {
  id: number;
  branchId: number;
  branch?: BranchDto | null;
  name: string;
  address: string;
  ownerName: string;
  ownerPhone: string;
  type: PropertyType;
  status: PropertyStatus;
  description: string | null;
  images: string[];
  unitCount?: number;
  occupiedCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface PropertiesListResponse {
  statusCode: number;
  message?: string;
  data: PropertyDto[];
  total: number;
  page: number;
  limit: number;
}

export interface CreatePropertyPayload {
  branchId: number;
  name: string;
  address: string;
  ownerName: string;
  ownerPhone: string;
  type: PropertyType;
  status: PropertyStatus;
  description?: string;
  images?: string[];
}

export type UpdatePropertyPayload = Partial<CreatePropertyPayload>;

@Injectable({ providedIn: 'root' })
export class PropertiesApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/properties`;

  list(
    page = 1,
    limit = 10,
    search?: string,
    branchId?: number,
  ): Observable<PropertiesListResponse> {
    let params = new HttpParams()
      .set('page', String(page))
      .set('limit', String(limit));
    if (search?.trim()) params = params.set('search', search.trim());
    if (branchId != null) params = params.set('branchId', String(branchId));
    return this.http.get<PropertiesListResponse>(this.base, { params });
  }

  /**
   * Fetch all properties (up to 100) the caller has access to, for use in
   * dropdowns. Falls back to `[]` instead of toasting when the caller lacks
   * `properties:read` so non-PM users opening dialogs still get a usable form.
   */
  listSafe(branchId?: number): Observable<PropertyDto[]> {
    let params = new HttpParams().set('page', '1').set('limit', '100');
    if (branchId != null) params = params.set('branchId', String(branchId));
    return this.http
      .get<PropertiesListResponse>(this.base, {
        params,
        ...skipErrorToast(),
      })
      .pipe(
        map((r) => r.data ?? []),
        catchError(() => of<PropertyDto[]>([])),
      );
  }

  getById(id: number): Observable<PropertyDto> {
    return this.http
      .get<ApiEnvelope<PropertyDto>>(`${this.base}/${id}`)
      .pipe(map((r) => r.data));
  }

  create(payload: CreatePropertyPayload): Observable<PropertyDto> {
    return this.http
      .post<ApiEnvelope<PropertyDto>>(this.base, payload)
      .pipe(map((r) => r.data));
  }

  update(id: number, payload: UpdatePropertyPayload): Observable<PropertyDto> {
    return this.http
      .patch<ApiEnvelope<PropertyDto>>(`${this.base}/${id}`, payload)
      .pipe(map((r) => r.data));
  }

  remove(id: number): Observable<{ id: number }> {
    return this.http
      .delete<ApiEnvelope<{ id: number }>>(`${this.base}/${id}`)
      .pipe(map((r) => r.data));
  }
}
