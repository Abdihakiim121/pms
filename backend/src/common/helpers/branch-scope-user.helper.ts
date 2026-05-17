import { Role } from '../enums';

interface BranchScopedUser {
  role: Role;
  branchId: number | null;
}

/** Returns concrete branch id to enforce, or undefined to mean "no filter" (cross-branch allowed). */
export function resolveEffectiveBranchScope(
  user: BranchScopedUser,
  explicitBranchId?: number,
): number | undefined {
  if (user.role === Role.SUPER_ADMIN) {
    if (explicitBranchId != null) return explicitBranchId;
    return undefined;
  }
  return user.branchId ?? undefined;
}
