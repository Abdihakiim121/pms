import { inject } from '@angular/core';
import type { CanActivateFn } from '@angular/router';
import { Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Requires ALL listed permissions (JWT wildcard `*` satisfies any). */
export function permissionGuard(required: readonly string[]): CanActivateFn {
  return () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    if (!auth.isLoggedIn()) return router.createUrlTree(['/login']);
    if (!auth.canAccess(required)) return router.createUrlTree(['/dashboard']);
    return true;
  };
}

/** Requires ANY of the listed permissions. */
export function permissionAnyGuard(candidates: readonly string[]): CanActivateFn {
  return () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    if (!auth.isLoggedIn()) return router.createUrlTree(['/login']);
    if (!auth.canAccessAny(candidates)) return router.createUrlTree(['/dashboard']);
    return true;
  };
}
