import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, type Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import type { ApiEnvelope, PagedResponse } from '../../core/models/api-response.model';

export type MaintenanceStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';

export const MAINTENANCE_STATUSES: readonly { value: MaintenanceStatus; label: string }[] = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'IN_PROGRESS', label: 'In progress' },
  { value: 'COMPLETED', label: 'Completed' },
];

export interface MaintenanceRequestDto {
  id: number;
  unitId: number;
  tenantId: number | null;
  assignedToId: number | null;
  title: string;
  description: string;
  status: MaintenanceStatus;
  cost: string | null;
  resolvedAt: string | null;
  unit?: { id: number; unitNumber: string; property?: { name: string } | null } | null;
  tenant?: { id: number; fullName: string } | null;
  assignedTo?: { id: number; fullName: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateMaintenancePayload {
  unitId: number;
  tenantId?: number | null;
  title: string;
  description: string;
  cost?: string | null;
  assignedToId?: number | null;
}

export interface UpdateMaintenancePayload {
  status?: MaintenanceStatus;
  title?: string;
  description?: string;
  cost?: string | null;
  assignedToId?: number | null;
}

@Injectable({ providedIn: 'root' })
export class MaintenanceApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/maintenance`;

  list(
    page = 1,
    limit = 20,
    branchId?: number,
    status?: MaintenanceStatus,
  ): Observable<PagedResponse<MaintenanceRequestDto>> {
    let params = new HttpParams()
      .set('page', String(page))
      .set('limit', String(limit));
    if (branchId != null) params = params.set('branchId', String(branchId));
    if (status) params = params.set('status', status);
    return this.http.get<PagedResponse<MaintenanceRequestDto>>(this.base, { params });
  }

  create(payload: CreateMaintenancePayload): Observable<MaintenanceRequestDto> {
    return this.http
      .post<ApiEnvelope<MaintenanceRequestDto>>(this.base, payload)
      .pipe(map((r) => r.data));
  }

  update(id: number, payload: UpdateMaintenancePayload): Observable<MaintenanceRequestDto> {
    return this.http
      .patch<ApiEnvelope<MaintenanceRequestDto>>(`${this.base}/${id}`, payload)
      .pipe(map((r) => r.data));
  }

  remove(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
}
