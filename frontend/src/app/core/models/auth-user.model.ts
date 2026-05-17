/** Sanitized user returned from Nest login / users CRUD (see backend UsersService). */
export interface AuthUserSummary {
  id: number;
  fullName: string;
  email: string;
  role: string;
  branchId: number | null;
  roleId?: number | null;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface LoginResponsePayload {
  user: AuthUserSummary;
  accessToken: string;
  refreshToken: string;
}

/** `GET /auth/me` — sanitized user + effective permission claims. */
export interface MeResponse extends AuthUserSummary {
  permissions: string[];
}
