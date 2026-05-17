import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, map, of, type Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import type { ApiEnvelope } from '../../core/models/api-response.model';
import { skipErrorToast } from '../../core/http/http-context.tokens';

export interface BranchDto {
  id: number;
  name: string;
  location: string;
  phone: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateBranchPayload {
  name: string;
  location: string;
  phone: string;
  isActive?: boolean;
}

export interface UpdateBranchPayload {
  name?: string;
  location?: string;
  phone?: string;
  isActive?: boolean;
}

@Injectable({ providedIn: 'root' })
export class BranchesApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/branches`;

  list(): Observable<BranchDto[]> {
    return this.http
      .get<ApiEnvelope<BranchDto[]>>(this.base)
      .pipe(map((r) => r.data ?? []));
  }

  /**
   * Soft variant used by Management dropdowns (role + user form dialogs).
   * Falls back to `[]` when the caller lacks `branches:read` so the dialog
   * still renders for branch-scoped admins.
   */
  listSafe(): Observable<BranchDto[]> {
    return this.http
      .get<ApiEnvelope<BranchDto[]>>(this.base, skipErrorToast())
      .pipe(
        map((r) => r.data ?? []),
        catchError(() => of<BranchDto[]>([])),
      );
  }

  getById(id: number): Observable<BranchDto> {
    return this.http
      .get<ApiEnvelope<BranchDto>>(`${this.base}/${id}`)
      .pipe(map((r) => r.data));
  }

  create(payload: CreateBranchPayload): Observable<BranchDto> {
    return this.http
      .post<ApiEnvelope<BranchDto>>(this.base, payload)
      .pipe(map((r) => r.data));
  }

  update(id: number, payload: UpdateBranchPayload): Observable<BranchDto> {
    return this.http
      .patch<ApiEnvelope<BranchDto>>(`${this.base}/${id}`, payload)
      .pipe(map((r) => r.data));
  }

  remove(id: number): Observable<{ deleted: number }> {
    return this.http
      .delete<ApiEnvelope<{ deleted: number }>>(`${this.base}/${id}`)
      .pipe(map((r) => r.data));
  }
}
