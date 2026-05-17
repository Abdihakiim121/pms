import type { ObjectLiteral } from 'typeorm';
import { SelectQueryBuilder } from 'typeorm';
import { ForbiddenException } from '@nestjs/common';
import type { JwtUserPayload } from '../interfaces/jwt-user.interface';
import { Role } from '../enums';

/** Apply branch isolation to a query builder joined with an alias exposing `branchId`. */
export function applyBranchScope<T extends ObjectLiteral>(
  qb: SelectQueryBuilder<T>,
  alias: string,
  user: JwtUserPayload,
): SelectQueryBuilder<T> {
  if (user.role === Role.SUPER_ADMIN) return qb;

  const branchColumn = `${alias}.branchId`;
  if (!user.branchId) {
    throw new ForbiddenException('Branch assignment required for this user');
  }

  qb.andWhere(`${branchColumn} = :__branchScopeId`, {
    __branchScopeId: user.branchId,
  });
  return qb;
}
