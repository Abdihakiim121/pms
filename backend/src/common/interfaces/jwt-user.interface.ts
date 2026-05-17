import { Role } from '../enums/role.enum';
import { Permission } from '../enums/permission.enum';

/** Populated by `JwtStrategy.validate()` onto `request.user`. */
export interface JwtUserPayload {
  sub: number;
  id: number;
  email: string;
  role: Role;
  branchId: number | null;
  fullName: string;
  permissions: Permission[];
}
