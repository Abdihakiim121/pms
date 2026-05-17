import type { JwtUserPayload } from './jwt-user.interface';
import { Role } from '../enums/role.enum';
import { Permission } from '../enums/permission.enum';

export type AuthUser = JwtUserPayload;

/** Shape of the signed access-token body. */
export interface JwtPayload {
  sub: number;
  email: string;
  role: Role;
  branchId: number | null;
  fullName: string;
  permissions: Permission[];
  type?: string;
  iat?: number;
  exp?: number;
}
