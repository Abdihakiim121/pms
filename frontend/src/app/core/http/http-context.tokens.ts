import { HttpContext, HttpContextToken } from '@angular/common/http';

/**
 * Per-request opt-outs for our global HTTP interceptors.
 *
 * Defaults are `false`, which means every request goes through the toast +
 * progress bar by default. Set these via `context: skipErrorToast(true)` (or
 * combined via `skipUi(true)`) when a screen handles errors inline (e.g. a
 * form with its own banner) or needs to suppress the loading bar (silent
 * background polling).
 */
export const SKIP_ERROR_TOAST = new HttpContextToken<boolean>(() => false);
export const SKIP_LOADING_BAR = new HttpContextToken<boolean>(() => false);

/** Convenience: opt out of the global error toast for this request. */
export function skipErrorToast(value = true): { context: HttpContext } {
  return { context: new HttpContext().set(SKIP_ERROR_TOAST, value) };
}

/** Convenience: opt out of the loading bar for this request. */
export function skipLoadingBar(value = true): { context: HttpContext } {
  return { context: new HttpContext().set(SKIP_LOADING_BAR, value) };
}

/** Convenience: opt out of BOTH the loading bar and the error toast. */
export function skipUi(value = true): { context: HttpContext } {
  const ctx = new HttpContext()
    .set(SKIP_ERROR_TOAST, value)
    .set(SKIP_LOADING_BAR, value);
  return { context: ctx };
}
