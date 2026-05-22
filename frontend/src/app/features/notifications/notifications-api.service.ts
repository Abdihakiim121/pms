import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, type Observable } from 'rxjs';

import { environment } from '../../../environments/environment';
import type { ApiEnvelope } from '../../core/models/api-response.model';

export type NotificationType = 'EMAIL' | 'SMS';
export type NotificationDeliveryStatus = 'PENDING' | 'SUCCESS' | 'FAILED';

export interface NotificationLogDto {
  id: number;
  type: NotificationType;
  recipient: string;
  subject: string | null;
  message: string;
  status: NotificationDeliveryStatus;
  sentAt: string;
  branchId: number | null;
  tenantId: number | null;
}

@Injectable({ providedIn: 'root' })
export class NotificationsApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/notifications`;

  logs(branchId?: number): Observable<NotificationLogDto[]> {
    let params = new HttpParams();
    if (branchId != null) params = params.set('branchId', String(branchId));
    return this.http
      .get<ApiEnvelope<NotificationLogDto[]>>(`${this.base}/logs`, { params })
      .pipe(map((r) => r.data ?? []));
  }
}
