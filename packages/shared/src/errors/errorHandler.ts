import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { AppError } from './AppError';

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      code: err.code,
      message: err.message,
      details: err.details ?? null,
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      code: 'VALIDATION_ERROR',
      message: 'Error de validacion en los datos de entrada',
      details: err.errors.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
    return;
  }

  console.error('[UrbanFlow Error]', err);
  const devMessage =
    process.env.NODE_ENV !== 'production' && err instanceof Error
      ? err.message
      : null;

  res.status(500).json({
    code: 'INTERNAL_SERVER_ERROR',
    message: devMessage
      ? `Error interno del servidor: ${devMessage}`
      : 'Error interno del servidor',
    details: devMessage ? { rawError: devMessage } : null,
  });
}
