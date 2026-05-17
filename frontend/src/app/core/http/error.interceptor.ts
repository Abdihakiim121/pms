import { inject } from '@angular/core';
import {
  HttpErrorResponse,
  type HttpInterceptorFn,
} from '@angular/common/http';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

import { UiToastService } from '../../ui/toast/ui-toast.service';
import { AuthService } from '../auth/auth.service';
import { SKIP_ERROR_TOAST } from './http-context.tokens';

/**
 * Centralized error popup interceptor.
 *
 * - Any failing HTTP request raises a timed toast describing the problem.
 * - 401 clears the local session and redirects to /login (token expired or
 *   revoked). Clearing matters: without it, `guestGuard` on /login would see
 *   the still-decodable JWT and bounce the user back to /dashboard.
 * - 403 is treated as an authorization error and stays on the page.
 * - 0 / network failures get a "cannot reach server" message.
 * - Requests marked with `SKIP_ERROR_TOAST` (e.g. login form, /auth/me hydrate,
 *   forms that show inline banners) are passed through without toasting.
 *
 * Errors are still re-thrown so callers can run cleanup (loading flags, set
 * inline state, etc.) — the toast is purely additive.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const toasts = inject(UiToastService);
  const router = inject(Router);
  const auth = inject(AuthService);
  const skip = req.context.get(SKIP_ERROR_TOAST);

  return next(req).pipe(
    catchError((err: unknown) => {
      if (!(err instanceof HttpErrorResponse)) {
        return throwError(() => err);
      }

      const { status } = err;
      const serverMsg = extractServerMessage(err);

      // Auth flow: token expired / revoked. Always end the session — even
      // for requests that opted out of error toasts — so the next guard
      // run sends the user to /login instead of bouncing them.
      if (status === 401) {
        auth.clearSession();
        if (!skip) {
          toasts.warning(
            'Session ended',
            serverMsg ?? 'Please sign in again to continue.',
          );
        }
        const onLogin = router.url.startsWith('/login');
        if (!onLogin) {
          void router.navigate(['/login'], {
            queryParams: { returnUrl: router.url },
          });
        }
        return throwError(() => err);
      }

      if (skip) {
        return throwError(() => err);
      }

      if (status === 403) {
        toasts.error(
          'Access denied',
          serverMsg ?? "You don't have permission to perform this action.",
        );
        return throwError(() => err);
      }

      if (status === 0) {
        toasts.error(
          'Cannot reach the server',
          'Check your connection or try again in a moment.',
        );
        return throwError(() => err);
      }

      if (status >= 500) {
        toasts.error(
          'Server error',
          serverMsg ?? `Something went wrong on our side (${status}).`,
        );
        return throwError(() => err);
      }

      // Other 4xx: validation, conflict, not-found, etc.
      toasts.error(
        defaultTitleForStatus(status),
        serverMsg ?? `Request failed with status ${status}.`,
      );
      return throwError(() => err);
    }),
  );
};

function extractServerMessage(err: HttpErrorResponse): string | null {
  const body = err.error;
  if (body == null) return null;
  if (typeof body === 'string') return body;
  if (typeof body.message === 'string') return body.message;
  if (Array.isArray(body.message)) {
    return body.message.filter(Boolean).join(' · ');
  }
  return null;
}

function defaultTitleForStatus(status: number): string {
  switch (status) {
    case 400:
      return 'Invalid request';
    case 404:
      return 'Not found';
    case 409:
      return 'Conflict';
    case 422:
      return 'Validation failed';
    case 429:
      return 'Too many requests';
    default:
      return `Request failed`;
  }
}
