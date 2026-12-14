import type {
  NextFunction,
  Request,
  Response,
} from 'express';

/**
 * API filters accept scalar strings; reject parameter pollution before
 * controllers coerce them.
 */
export function queryValidationMiddleware(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  if (
    Object.entries(request.query).some(
      (
        [key, value],
      ) => key.includes('[') || key.includes(']') ||
        typeof value !== 'string',
    )
  ) {
    response
      .status(422)
      .json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Parameter query harus berupa nilai tunggal.',
        },
      });
    return;
  }
  next();
}
