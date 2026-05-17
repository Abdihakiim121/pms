/** Decode JWT payload (browser). Server remains source of truth. */
export interface AccessTokenClaims {
  sub: number;
  email?: string;
  role?: string;
  branchId: number | null;
  fullName?: string;
  permissions?: string[];
  type?: string;
  exp?: number;
  iat?: number;
}

function base64UrlDecodeJson(segment: string): unknown {
  let base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
  const pad = base64.length % 4;
  if (pad) base64 += '='.repeat(4 - pad);
  return JSON.parse(atob(base64));
}

export function decodeJwtPayload<T extends object = AccessTokenClaims>(
  token: string,
): T {
  const part = token.split('.')[1];
  if (!part) throw new Error('Invalid token');
  return base64UrlDecodeJson(part) as T;
}

/** True when `exp` is in the future (skew buffer for clock drift). */
export function isJwtNotExpired(token: string, skewSeconds = 30): boolean {
  try {
    const claims = decodeJwtPayload<AccessTokenClaims>(token);
    if (claims.exp == null) return true;
    return claims.exp * 1000 > Date.now() + skewSeconds * 1000;
  } catch {
    return false;
  }
}
