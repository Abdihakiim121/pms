/** Matches backend `Permission.WILDCARD` (`*`) for super admins. */
export function hasPermission(
  granted: readonly string[] | undefined | null,
  required: string,
): boolean {
  if (!granted?.length) return false;
  if (granted.includes('*')) return true;
  return granted.includes(required);
}

export function hasAllPermissions(
  granted: readonly string[] | undefined | null,
  required: readonly string[],
): boolean {
  if (!required.length) return true;
  return required.every((p) => hasPermission(granted, p));
}

export function hasAnyPermission(
  granted: readonly string[] | undefined | null,
  candidates: readonly string[],
): boolean {
  if (!candidates.length) return true;
  return candidates.some((p) => hasPermission(granted, p));
}
