import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, type Observable } from 'rxjs';

import { environment } from '../../../../environments/environment';
import type { ApiEnvelope } from '../../../core/models/api-response.model';

export interface RoleDto {
  id: number;
  name: string;
  description: string | null;
  isSystem: boolean;
  branchId: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateRolePayload {
  name: string;
  description?: string;
  branchId?: number | null;
  permissions?: string[];
}

export interface UpdateRolePayload {
  name?: string;
  description?: string | null;
  branchId?: number | null;
  permissions?: string[];
}

@Injectable({ providedIn: 'root' })
export class RolesApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/roles`;

  list(branchId?: number): Observable<RoleDto[]> {
    let params = new HttpParams();
    if (branchId != null) params = params.set('branchId', String(branchId));
    return this.http
      .get<ApiEnvelope<RoleDto[]>>(this.base, { params })
      .pipe(map((r) => r.data));
  }

  getById(id: number): Observable<RoleDto> {
    return this.http
      .get<ApiEnvelope<RoleDto>>(`${this.base}/${id}`)
      .pipe(map((r) => r.data));
  }

  create(payload: CreateRolePayload): Observable<RoleDto> {
    return this.http
      .post<ApiEnvelope<RoleDto>>(this.base, payload)
      .pipe(map((r) => r.data));
  }

  update(id: number, payload: UpdateRolePayload): Observable<RoleDto> {
    return this.http
      .patch<ApiEnvelope<RoleDto>>(`${this.base}/${id}`, payload)
      .pipe(map((r) => r.data));
  }

  remove(id: number): Observable<{ id: number }> {
    return this.http
      .delete<ApiEnvelope<{ id: number }>>(`${this.base}/${id}`)
      .pipe(map((r) => r.data));
  }

  getPermissions(id: number): Observable<string[]> {
    return this.http
      .get<ApiEnvelope<string[]>>(`${this.base}/${id}/permissions`)
      .pipe(map((r) => r.data));
  }

  replacePermissions(id: number, permissions: string[]): Observable<string[]> {
    return this.http
      .put<ApiEnvelope<string[]>>(`${this.base}/${id}/permissions`, { permissions })
      .pipe(map((r) => r.data));
  }

  assignToUser(userId: number, roleId: number): Observable<unknown> {
    return this.http
      .put<ApiEnvelope<unknown>>(`${this.base}/users/${userId}`, { roleId })
      .pipe(map((r) => r.data));
  }
}
