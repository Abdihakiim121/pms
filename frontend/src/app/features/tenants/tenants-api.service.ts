import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, of, type Observable } from 'rxjs';
import { map } from 'rxjs/operators';

import { environment } from '../../../environments/environment';
import type { ApiEnvelope } from '../../core/models/api-response.model';
import type { BranchDto } from '../branches/branches-api.service';
import { skipErrorToast } from '../../core/http/http-context.tokens';

/** Build a browser URL for a stored path (e.g. `/uploads/tenants/12/x.pdf`). */
export function tenantDocumentPublicUrl(storedPath: string): string {
  const base = environment.apiUrl.replace(/\/$/, '');
  if (!storedPath) return base;
  if (/^https?:\/\//i.test(storedPath)) return storedPath;
  const rel = storedPath.startsWith('/') ? storedPath : `/${storedPath}`;
  return `${base}${rel}`;
}

export interface TenantDocumentTypeDto {
  id: number;
  code: string;
  name: string;
  description: string | null;
  isActive: boolean;
  sortOrder: number;
}

export interface TenantStoredDocumentDto {
  id: number;
  tenantId: number;
  documentTypeId: number;
  documentType?: TenantDocumentTypeDto | null;
  originalFileName: string;
  storedRelativePath: string;
  mimeType: string | null;
  sizeBytes: number | null;
  notes: string | null;
  createdAt: string;
}

export interface TenantDto {
  id: number;
  branchId: number;
  branch?: BranchDto | null;
  fullName: string;
  phone: string;
  email: string | null;
  nationalId: string | null;
  emergencyContact: string | null;
  emergencyPhone: string | null;
  tenantDocuments?: TenantStoredDocumentDto[];
  createdAt?: string;
  updatedAt?: string;
}

export interface TenantsListResponse {
  statusCode: number;
  message?: string;
  data: TenantDto[];
  total: number;
  page: number;
  limit: number;
}

export interface CreateTenantPayload {
  branchId: number;
  fullName: string;
  phone: string;
  email?: string | null;
  nationalId?: string | null;
  emergencyContact?: string | null;
  emergencyPhone?: string | null;
}

export type UpdateTenantPayload = Partial<CreateTenantPayload>;

@Injectable({ providedIn: 'root' })
export class TenantsApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/tenants`;

  list(
    page = 1,
    limit = 10,
    search?: string,
    branchId?: number,
  ): Observable<TenantsListResponse> {
    let params = new HttpParams()
      .set('page', String(page))
      .set('limit', String(limit));
    if (search?.trim()) params = params.set('search', search.trim());
    if (branchId != null) params = params.set('branchId', String(branchId));
    return this.http.get<TenantsListResponse>(this.base, { params });
  }

  listSafe(branchId?: number): Observable<TenantDto[]> {
    let params = new HttpParams().set('page', '1').set('limit', '100');
    if (branchId != null) params = params.set('branchId', String(branchId));
    return this.http
      .get<TenantsListResponse>(this.base, { params, ...skipErrorToast() })
      .pipe(
        map((r) => r.data ?? []),
        catchError(() => of<TenantDto[]>([])),
      );
  }

  getById(id: number): Observable<TenantDto> {
    return this.http
      .get<ApiEnvelope<TenantDto>>(`${this.base}/${id}`)
      .pipe(map((r) => r.data));
  }

  /** Controlled vocabulary from `tenant_document_types` (DB). */
  listDocumentTypes(): Observable<TenantDocumentTypeDto[]> {
    return this.http
      .get<ApiEnvelope<TenantDocumentTypeDto[]>>(`${this.base}/document-types`)
      .pipe(map((r) => r.data ?? []));
  }

  listTenantDocuments(tenantId: number): Observable<TenantStoredDocumentDto[]> {
    return this.http
      .get<
        ApiEnvelope<TenantStoredDocumentDto[]>
      >(`${this.base}/${tenantId}/documents`)
      .pipe(map((r) => r.data ?? []));
  }

  create(payload: CreateTenantPayload): Observable<TenantDto> {
    return this.http
      .post<ApiEnvelope<TenantDto>>(this.base, payload)
      .pipe(map((r) => r.data));
  }

  update(id: number, payload: UpdateTenantPayload): Observable<TenantDto> {
    return this.http
      .patch<ApiEnvelope<TenantDto>>(`${this.base}/${id}`, payload)
      .pipe(map((r) => r.data));
  }

  remove(id: number): Observable<{ id: number }> {
    return this.http
      .delete<ApiEnvelope<{ id: number }>>(`${this.base}/${id}`)
      .pipe(map((r) => r.data));
  }

  /**
   * Multipart: `file` (required), `documentTypeId` (FK to tenant_document_types),
   * optional `notes`.
   */
  uploadTenantDocument(
    tenantId: number,
    file: File,
    documentTypeId: number,
    notes?: string | null,
  ): Observable<TenantStoredDocumentDto> {
    const body = new FormData();
    body.append('file', file, file.name);
    body.append('documentTypeId', String(documentTypeId));
    if (notes?.trim()) body.append('notes', notes.trim());
    return this.http
      .post<
        ApiEnvelope<TenantStoredDocumentDto>
      >(`${this.base}/${tenantId}/documents`, body)
      .pipe(map((r) => r.data));
  }

  removeTenantDocument(
    tenantId: number,
    documentId: number,
  ): Observable<{ id: number }> {
    return this.http
      .delete<
        ApiEnvelope<{ id: number }>
      >(`${this.base}/${tenantId}/documents/${documentId}`)
      .pipe(map((r) => r.data));
  }
}
