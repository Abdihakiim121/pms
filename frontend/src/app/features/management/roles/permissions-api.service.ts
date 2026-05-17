import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, type Observable } from 'rxjs';

import { environment } from '../../../../environments/environment';
import type { ApiEnvelope } from '../../../core/models/api-response.model';

export interface PermissionDto {
  key: string;
  label: string;
}

@Injectable({ providedIn: 'root' })
export class PermissionsApiService {
  private readonly http = inject(HttpClient);

  list(): Observable<PermissionDto[]> {
    return this.http
      .get<ApiEnvelope<PermissionDto[]>>(`${environment.apiUrl}/permissions`)
      .pipe(map((r) => r.data));
  }
}
