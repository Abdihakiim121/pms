import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

@Injectable()
export class TransformResponseInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const res = context.switchToHttp().getResponse();
    return next.handle().pipe(
      map((body) => {
        if (
          body !== null &&
          typeof body === 'object' &&
          'statusCode' in body &&
          'data' in body
        ) {
          return body;
        }

        if (
          body !== null &&
          typeof body === 'object' &&
          'data' in body &&
          'total' in body &&
          'page' in body &&
          'limit' in body
        ) {
          return {
            statusCode: res.statusCode,
            message: 'Success',
            ...body,
          };
        }

        return {
          statusCode: res.statusCode,
          message: 'Success',
          data: body,
        };
      }),
    );
  }
}
