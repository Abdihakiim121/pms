import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

import type { Params } from 'nestjs-pino';
import type { ConfigService } from '@nestjs/config';

/**
 * Builds nestjs-pino options: JSON logs (prod), pino-pretty (dev/test),
 * request IDs (honour X-Request-Id / X-Correlation-Id or assign UUID).
 */
export function buildLoggerParams(config: ConfigService): Params {
  const nodeEnv = config.get<string>('NODE_ENV') ?? 'development';
  const isProd = nodeEnv === 'production';
  const logLevel =
    config.get<string>('LOG_LEVEL') ?? (isProd ? 'info' : 'debug');

  return {
    pinoHttp: {
      level: logLevel,

      ...(isProd
        ? {}
        : {
            transport: {
              target: 'pino-pretty',
              options: {
                singleLine: true,
                colorize: true,
              },
            },
          }),

      genReqId: (req: IncomingMessage, res: ServerResponse) => {
        const raw =
          req.headers['x-request-id'] ??
          req.headers['x-correlation-id'];
        const fromHeader =
          typeof raw === 'string' ? raw : Array.isArray(raw) ? raw[0] : undefined;
        const id =
          typeof fromHeader === 'string' &&
          fromHeader.trim().length > 0 &&
          !fromHeader.includes('..')
            ? fromHeader.trim().slice(0, 128)
            : randomUUID();
        res.setHeader('X-Request-Id', id);
        return id;
      },

      customProps: (req: IncomingMessage) => ({
        requestId: req.id != null ? String(req.id) : undefined,
      }),

      autoLogging: {
        ignore: (req) => {
          const url = typeof req.url === 'string' ? req.url : '';
          return (
            url.startsWith('/uploads/') ||
            url.endsWith('.map') ||
            url.startsWith('/favicon')
          );
        },
      },

      redact: {
        paths: [
          'req.headers.authorization',
          'req.headers.cookie',
          'headers.authorization',
          'headers.cookie',
        ],
        remove: true,
      },
    },
  };
}
