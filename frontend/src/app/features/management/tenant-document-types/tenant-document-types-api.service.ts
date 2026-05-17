import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, type Observable } from 'rxjs';

import { environment } from '../../../../environments/environment';
import type { ApiEnvelope } from '../../../core/models/api-response.model';
import type { TenantDocumentTypeDto } from '../../tenants/tenants-api.service';

export interface CreateTenantDocumentTypePayload {
  code: string;
  name: string;
  description?: string | null;
  isActive?: boolean;
  sortOrder?: number;
}

export type UpdateTenantDocumentTypePayload =
  Partial<CreateTenantDocumentTypePayload>;

@Injectable({ providedIn: 'root' })
export class TenantDocumentTypesApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/tenant-document-types`;

  list(): Observable<TenantDocumentTypeDto[]> {
    return this.http
      .get<ApiEnvelope<TenantDocumentTypeDto[]>>(this.base)
      .pipe(map((r) => r.data ?? []));
  }

  create(
    payload: CreateTenantDocumentTypePayload,
  ): Observable<TenantDocumentTypeDto> {
    return this.http
      .post<ApiEnvelope<TenantDocumentTypeDto>>(this.base, payload)
      .pipe(map((r) => r.data));
  }

  update(
    id: number,
    payload: UpdateTenantDocumentTypePayload,
  ): Observable<TenantDocumentTypeDto> {
    return this.http
      .patch<ApiEnvelope<TenantDocumentTypeDto>>(
        `${this.base}/${id}`,
        payload,
      )
      .pipe(map((r) => r.data));
  }

  remove(id: number): Observable<{ id: number }> {
    return this.http
      .delete<ApiEnvelope<{ id: number }>>(`${this.base}/${id}`)
      .pipe(map((r) => r.data));
  }
}
