import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { environment } from '../../../environments/environment';
import type { ApiEnvelope } from '../models/api-response.model';
import type {
  AuthUserSummary,
  LoginResponsePayload,
  MeResponse,
} from '../models/auth-user.model';
import {
  type AccessTokenClaims,
  decodeJwtPayload,
  isJwtNotExpired,
} from './jwt.util';
import { hasAllPermissions, hasAnyPermission } from './permission.util';
import { STORAGE_ACCESS, STORAGE_REFRESH } from './auth.constants';
import { skipErrorToast } from '../http/http-context.tokens';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly accessTokenSignal = signal<string | null>(null);
  private readonly claimsSignal = signal<AccessTokenClaims | null>(null);
  private readonly userSummarySignal = signal<AuthUserSummary | null>(null);

  readonly permissions = computed(() => this.claimsSignal()?.permissions ?? []);

  readonly fullName = computed(
    () =>
      this.userSummarySignal()?.fullName ??
      this.claimsSignal()?.fullName ??
      'User',
  );

  readonly isLoggedIn = computed(() => {
    const t = this.accessTokenSignal();
    return !!t && isJwtNotExpired(t);
  });

  constructor() {
    this.syncFromStorage();
  }

  /** Restore session (refresh access token when refresh JWT still valid). */
  async hydrateFromStorage(): Promise<void> {
    const accessStored = localStorage.getItem(STORAGE_ACCESS);

    if (accessStored && isJwtNotExpired(accessStored)) {
      this.accessTokenSignal.set(accessStored);
      this.applyClaimsFromToken(accessStored);
      await this.refreshProfileFromApi();
      return;
    }

    const refreshRaw = localStorage.getItem(STORAGE_REFRESH);
    if (refreshRaw && isJwtNotExpired(refreshRaw)) {
      try {
        await this.performRefresh(refreshRaw);
        await this.refreshProfileFromApi();
      } catch {
        this.clearSession();
      }
      return;
    }

    this.clearSession();
  }

  private persistTokens(access: string, refresh: string): void {
    localStorage.setItem(STORAGE_ACCESS, access);
    localStorage.setItem(STORAGE_REFRESH, refresh);
    this.accessTokenSignal.set(access);
    this.applyClaimsFromToken(access);
  }

  private syncFromStorage(): void {
    const access = localStorage.getItem(STORAGE_ACCESS);
    this.accessTokenSignal.set(access);
    if (access && isJwtNotExpired(access)) this.applyClaimsFromToken(access);
    else this.claimsSignal.set(null);
  }

  private applyClaimsFromToken(access: string): void {
    try {
      this.claimsSignal.set(decodeJwtPayload<AccessTokenClaims>(access));
    } catch {
      this.claimsSignal.set(null);
    }
  }

  getAccessToken(): string | null {
    const t = this.accessTokenSignal();
    return t && isJwtNotExpired(t) ? t : null;
  }

  /** Load latest profile from API; clears session on 401 (revoked / deactivated). */
  async refreshProfileFromApi(): Promise<void> {
    const token = this.getAccessToken();
    if (!token) return;

    try {
      const res = await firstValueFrom(
        this.http.get<ApiEnvelope<MeResponse>>(
          `${environment.apiUrl}/auth/me`,
          skipErrorToast(),
        ),
      );
      const d = res.data;
      const profile: AuthUserSummary = {
        id: d.id,
        fullName: d.fullName,
        email: d.email,
        role: d.role,
        branchId: d.branchId,
        roleId: d.roleId ?? null,
        isActive: d.isActive,
        createdAt: d.createdAt,
        updatedAt: d.updatedAt,
      };
      this.userSummarySignal.set(profile);
    } catch (e) {
      if (e instanceof HttpErrorResponse && e.status === 401) {
        this.clearSession();
        await this.router.navigateByUrl('/login');
      }
    }
  }

  canAccess(required?: string | readonly string[]): boolean {
    if (required == null) return true;
    const list = typeof required === 'string' ? [required] : [...required];
    if (!list.length) return true;
    return hasAllPermissions(this.permissions(), list);
  }

  /** True if the user holds ANY of the listed permissions (or wildcard). */
  canAccessAny(candidates?: readonly string[]): boolean {
    if (!candidates?.length) return true;
    return hasAnyPermission(this.permissions(), candidates);
  }

  /** Legacy role enum from JWT (e.g. `super_admin`). */
  readonly role = computed(() => this.claimsSignal()?.role ?? null);

  readonly isSuperAdmin = computed(() => this.role() === 'super_admin');

  /**
   * Branch the user is scoped to. `null` for super-admin (global access).
   * Derived from JWT claims; `userSummarySignal` is preferred when present.
   */
  readonly branchId = computed<number | null>(
    () => this.userSummarySignal()?.branchId ?? this.claimsSignal()?.branchId ?? null,
  );

  login(email: string, password: string): Promise<void> {
    const url = `${environment.apiUrl}/auth/login`;
    return firstValueFrom(
      this.http.post<ApiEnvelope<LoginResponsePayload>>(
        url,
        {
          email: email.trim().toLowerCase(),
          password,
        },
        skipErrorToast(),
      ),
    ).then(async (body) => {
      this.patchSession(body.data);
      await this.refreshProfileFromApi();
    });
  }

  async logout(): Promise<void> {
    try {
      const token = this.getAccessToken();
      if (token) {
        await firstValueFrom(
          this.http.post(
            `${environment.apiUrl}/auth/logout`,
            {},
            skipErrorToast(),
          ),
        );
      }
    } catch {
      /* ignore network/auth errors — always clear locally */
    } finally {
      this.clearSession();
      await this.router.navigateByUrl('/login');
    }
  }

  /**
   * Drop all session state immediately (tokens + claims + cached profile).
   * Safe to call from interceptors when the server signals the session is
   * no longer valid. Does not navigate — the caller chooses where to go.
   */
  clearSession(): void {
    this.wipeSession();
  }

  private async performRefresh(refreshToken: string): Promise<void> {
    const url = `${environment.apiUrl}/auth/refresh`;
    const env = await firstValueFrom(
      this.http.post<
        ApiEnvelope<{ accessToken: string; refreshToken: string }>
      >(url, { refreshToken }, skipErrorToast()),
    );
    this.persistTokens(env.data.accessToken, env.data.refreshToken);
  }

  private patchSession(body: LoginResponsePayload): void {
    this.userSummarySignal.set(body.user);
    this.persistTokens(body.accessToken, body.refreshToken);
  }

  private wipeSession(): void {
    localStorage.removeItem(STORAGE_ACCESS);
    localStorage.removeItem(STORAGE_REFRESH);
    this.accessTokenSignal.set(null);
    this.claimsSignal.set(null);
    this.userSummarySignal.set(null);
  }
}
