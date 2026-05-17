import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

import { environment } from '../../../environments/environment';
import type { ApiEnvelope } from '../../core/models/api-response.model';
import type { AuthUserSummary } from '../../core/models/auth-user.model';

export interface UsersListResponse {
  statusCode: number;
  message?: string;
  data: AuthUserSummary[];
  total: number;
  page: number;
  limit: number;
}

export interface CreateUserPayload {
  fullName: string;
  email: string;
  password: string;
  branchId?: number | null;
  roleId?: number | null;
  role?: string;
}

export interface UpdateUserPayload {
  fullName?: string;
  email?: string;
  password?: string;
  branchId?: number | null;
  roleId?: number | null;
  role?: string;
  isActive?: boolean;
}

@Injectable({ providedIn: 'root' })
export class UsersApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/users`;

  list(
    page = 1,
    limit = 10,
    search?: string,
    isActive?: boolean,
  ): Observable<UsersListResponse> {
    let params = new HttpParams()
      .set('page', String(page))
      .set('limit', String(limit));
    if (search?.trim()) params = params.set('search', search.trim());
    if (isActive !== undefined) {
      params = params.set('isActive', String(isActive));
    }
    return this.http.get<UsersListResponse>(this.base, { params });
  }

  getById(id: number): Observable<AuthUserSummary> {
    return this.http
      .get<ApiEnvelope<AuthUserSummary>>(`${this.base}/${id}`)
      .pipe(map((r) => r.data));
  }

  create(payload: CreateUserPayload): Observable<AuthUserSummary> {
    return this.http
      .post<ApiEnvelope<AuthUserSummary>>(this.base, payload)
      .pipe(map((r) => r.data));
  }

  update(id: number, payload: UpdateUserPayload): Observable<AuthUserSummary> {
    return this.http
      .patch<ApiEnvelope<AuthUserSummary>>(`${this.base}/${id}`, payload)
      .pipe(map((r) => r.data));
  }

  remove(id: number): Observable<{ id: number }> {
    return this.http
      .delete<ApiEnvelope<{ id: number }>>(`${this.base}/${id}`)
      .pipe(map((r) => r.data));
  }
}
