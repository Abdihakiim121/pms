import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

import { environment } from '../../../environments/environment';
import type { ApiEnvelope } from '../../core/models/api-response.model';

export interface PropertyUnitSlotDto {
  id: number;
  propertyId: number;
  label: string;
  sortOrder: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
  /** Present when a unit row already uses this label on the property. */
  assignedToUnitId: number | null;
}

export interface CreatePropertyUnitSlotPayload {
  label: string;
  sortOrder?: number;
  isActive?: boolean;
}

export type UpdatePropertyUnitSlotPayload = Partial<CreatePropertyUnitSlotPayload>;

export interface BulkPropertyUnitSlotsPayload {
  labels: string[];
}

export interface BulkPropertyUnitSlotsResult {
  created: number;
  slots: PropertyUnitSlotDto[];
}

@Injectable({ providedIn: 'root' })
export class PropertyUnitSlotsApiService {
  private readonly http = inject(HttpClient);
  private readonly root = `${environment.apiUrl}/properties`;

  list(propertyId: number): Observable<PropertyUnitSlotDto[]> {
    return this.http
      .get<ApiEnvelope<PropertyUnitSlotDto[]>>(
        `${this.root}/${propertyId}/unit-slots`,
      )
      .pipe(map((r) => r.data));
  }

  create(
    propertyId: number,
    payload: CreatePropertyUnitSlotPayload,
  ): Observable<PropertyUnitSlotDto> {
    return this.http
      .post<ApiEnvelope<PropertyUnitSlotDto>>(
        `${this.root}/${propertyId}/unit-slots`,
        payload,
      )
      .pipe(map((r) => r.data));
  }

  bulk(
    propertyId: number,
    payload: BulkPropertyUnitSlotsPayload,
  ): Observable<BulkPropertyUnitSlotsResult> {
    return this.http
      .post<ApiEnvelope<BulkPropertyUnitSlotsResult>>(
        `${this.root}/${propertyId}/unit-slots/bulk`,
        payload,
      )
      .pipe(map((r) => r.data));
  }

  update(
    propertyId: number,
    slotId: number,
    payload: UpdatePropertyUnitSlotPayload,
  ): Observable<PropertyUnitSlotDto> {
    return this.http
      .patch<ApiEnvelope<PropertyUnitSlotDto>>(
        `${this.root}/${propertyId}/unit-slots/${slotId}`,
        payload,
      )
      .pipe(map((r) => r.data));
  }

  remove(propertyId: number, slotId: number): Observable<{ id: number }> {
    return this.http
      .delete<ApiEnvelope<{ id: number }>>(
        `${this.root}/${propertyId}/unit-slots/${slotId}`,
      )
      .pipe(map((r) => r.data));
  }
}
