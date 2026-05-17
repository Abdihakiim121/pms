import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import type { Request } from 'express';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

/** Mutating verbs we record for auditing (runs after handler success). */
const MUTABLE = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

@Injectable()
export class AuditLogInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<
      Request & {
        user?: {
          sub?: string | number;
          email?: string;
          role?: string;
          branchId?: string | number | null;
        };
      }
    >();
    const user = req.user;
    const method = req.method ?? '';
    const url = req.originalUrl ?? req.url ?? '';
    const log = req.log;

    return next.handle().pipe(
      tap(() => {
        if (!MUTABLE.has(method) || !log) return;

        log.info(
          {
            event: 'audit.mutation_ok',
            method,
            url,
            userId: user?.sub,
            email: user?.email,
            role: user?.role,
            branchId: user?.branchId,
          },
          'mutation completed',
        );
      }),
    );
  }
}
