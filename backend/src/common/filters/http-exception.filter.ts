import type { IncomingMessage } from 'node:http';

import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Logger } from 'nestjs-pino';
import type { Response } from 'express';

interface ErrorBodyShape {
  message: string | string[];
  statusCode: number;
  /** Echoes middleware request id for client ↔ log correlation */
  requestId?: string;
  data?: unknown;
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger: Logger) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    let requestId: string | undefined;
    let path: string | undefined;
    let method: string | undefined;

    try {
      const req = ctx.getRequest<IncomingMessage>();
      if (req.id != null) requestId = String(req.id);
      path = typeof req.url === 'string' ? req.url : undefined;
      method = typeof req.method === 'string' ? req.method : undefined;
    } catch {
      requestId = undefined;
    }

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Internal server error';
    let data: unknown = undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();
      if (typeof res === 'string') message = res;
      else if (typeof res === 'object' && res !== null) {
        const r = res as Record<string, unknown>;
        const m = r['message'];
        if (typeof m === 'string' || Array.isArray(m))
          message = m as string | string[];
        else message = HttpStatus[status] ?? `${status}`;
        data = r['error'];
      }

      if (status >= 500) {
        this.logger.warn(
          {
            requestId,
            path,
            method,
            status,
            message:
              typeof message === 'string'
                ? message
                : (message.filter(Boolean) as string[]).join(', '),
          },
          `HTTP ${status}`,
        );
      }
    } else if (exception instanceof Error) {
      this.logger.error(
        {
          err: exception,
          requestId,
          path,
          method,
        },
        'unhandled_exception',
      );
      message =
        process.env.NODE_ENV === 'production'
          ? message
          : (exception.message ?? message);
    }

    const messageStr =
      typeof message === 'string'
        ? message
        : (message.filter(Boolean) as string[]).join(', ');

    const body: ErrorBodyShape = {
      statusCode: status,
      message: messageStr,
      data,
    };
    if (requestId !== undefined && requestId !== '') body.requestId = requestId;

    response.status(status).json(body);
  }
}
