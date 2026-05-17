import { HttpInterceptorFn } from '@angular/common/http';
import { isJwtNotExpired } from './jwt.util';
import { STORAGE_ACCESS } from './auth.constants';

/** Avoid injecting `AuthService` here (would circularly depend on `HttpClient`). */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const url = req.url;
  if (url.includes('/auth/login') || url.includes('/auth/refresh')) {
    return next(req);
  }
  const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(STORAGE_ACCESS);
  if (!raw || !isJwtNotExpired(raw)) {
    return next(req);
  }
  return next(req.clone({ setHeaders: { Authorization: `Bearer ${raw}` } }));
};
