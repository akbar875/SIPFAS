import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Response } from 'express';
import { DomainError } from '@sipfas/shared-types';
import type { RequestWithId } from './request-id.middleware.js';

const statusByCode: Record<string, HttpStatus> = {
  DUPLICATE_TARGET_INVALID: HttpStatus.UNPROCESSABLE_ENTITY,
  CAPACITY_RESERVATION_REQUIRED: HttpStatus.CONFLICT,
  CAPACITY_POLICY_REQUIRED: HttpStatus.CONFLICT,
  PUBLIC_INTAKE_CLOSED: HttpStatus.SERVICE_UNAVAILABLE,
  VALIDATION_ERROR: HttpStatus.UNPROCESSABLE_ENTITY,
  ACCESS_FORBIDDEN: HttpStatus.FORBIDDEN,
  AUTHENTICATION_REQUIRED: HttpStatus.UNAUTHORIZED,
  ADMIN_LOGIN_INVALID: HttpStatus.UNAUTHORIZED,
  ADMIN_MFA_REQUIRED: HttpStatus.UNAUTHORIZED,
  REQUEST_RATE_LIMITED: HttpStatus.TOO_MANY_REQUESTS,
  IDEMPOTENCY_CONFLICT: HttpStatus.CONFLICT,
  RESOURCE_NOT_FOUND: HttpStatus.NOT_FOUND,
  TRACKING_NOT_CONFIGURED: HttpStatus.SERVICE_UNAVAILABLE,
  REPORT_INVALID_STATE: HttpStatus.CONFLICT,
  STATE_TRANSITION_CONFLICT: HttpStatus.CONFLICT,
  VERIFICATION_NOTE_REQUIRED: HttpStatus.UNPROCESSABLE_ENTITY,
  AFTER_EVIDENCE_REQUIRED: HttpStatus.UNPROCESSABLE_ENTITY,
  WORK_REPAIR_NOTE_REQUIRED: HttpStatus.UNPROCESSABLE_ENTITY,
  WORK_RESULT_NOTE_REQUIRED: HttpStatus.UNPROCESSABLE_ENTITY,
  MEDIA_FILE_INVALID: HttpStatus.UNPROCESSABLE_ENTITY,
  MEDIA_SIZE_INVALID: HttpStatus.PAYLOAD_TOO_LARGE,
  INVALID_TRACKING_TICKET: HttpStatus.UNAUTHORIZED,
  TRACKING_SESSION_REQUIRED: HttpStatus.UNAUTHORIZED,
  INVALID_TRACKING_RECOVERY: HttpStatus.UNAUTHORIZED,
  RECOVERY_CHALLENGE_INVALID: HttpStatus.UNAUTHORIZED,
  RECOVERY_CODE_INVALID: HttpStatus.UNAUTHORIZED,
  RECOVERY_LINK_INVALID: HttpStatus.UNAUTHORIZED,
  RECOVERY_ATTEMPTS_EXCEEDED: HttpStatus.TOO_MANY_REQUESTS,
  RECOVERY_GRANT_INVALID: HttpStatus.UNAUTHORIZED,
  RECOVERY_RATE_LIMITED: HttpStatus.TOO_MANY_REQUESTS,
  RECOVERY_DELIVERY_UNAVAILABLE: HttpStatus.SERVICE_UNAVAILABLE,
  TRACKING_CONTACT_NOT_FOUND: HttpStatus.NOT_FOUND,
  MEDIA_REPORT_RELATION_INVALID: HttpStatus.UNPROCESSABLE_ENTITY,
  FOLLOW_UP_COOLDOWN_ACTIVE: HttpStatus.TOO_MANY_REQUESTS,
  FOLLOW_UP_NOT_ALLOWED_FOR_STATUS: HttpStatus.CONFLICT,
  FOLLOW_UP_IDEMPOTENCY_CONFLICT: HttpStatus.CONFLICT,
  FOLLOW_UP_RATE_LIMITED: HttpStatus.TOO_MANY_REQUESTS,
  INVALID_COORDINATE: HttpStatus.UNPROCESSABLE_ENTITY,
  INVALID_LOCALE: HttpStatus.UNPROCESSABLE_ENTITY,
  GEOCODING_RATE_LIMITED: HttpStatus.TOO_MANY_REQUESTS,
  GEOCODING_TIMEOUT: HttpStatus.SERVICE_UNAVAILABLE,
  GEOCODING_UNAVAILABLE: HttpStatus.SERVICE_UNAVAILABLE,
  GEOCODING_INVALID_RESPONSE: HttpStatus.BAD_GATEWAY,
  FEEDBACK_RATING_INVALID: HttpStatus.UNPROCESSABLE_ENTITY,
  FEEDBACK_COMMENT_TOO_SHORT: HttpStatus.UNPROCESSABLE_ENTITY,
  FEEDBACK_COMMENT_TOO_LONG: HttpStatus.UNPROCESSABLE_ENTITY,
  FEEDBACK_COMMENT_INVALID: HttpStatus.UNPROCESSABLE_ENTITY,
  FEEDBACK_CONSENT_INVALID: HttpStatus.UNPROCESSABLE_ENTITY,
  FEEDBACK_PHOTO_REQUIRES_CONSENT: HttpStatus.UNPROCESSABLE_ENTITY,
  FEEDBACK_IDEMPOTENCY_KEY_REQUIRED: HttpStatus.UNPROCESSABLE_ENTITY,
  FEEDBACK_IDEMPOTENCY_CONFLICT: HttpStatus.CONFLICT,
  FEEDBACK_ALREADY_SUBMITTED: HttpStatus.CONFLICT,
  FEEDBACK_REPORT_NOT_COMPLETED: HttpStatus.CONFLICT,
  FEEDBACK_REPORT_REOPENED: HttpStatus.CONFLICT,
  FEEDBACK_WORK_RESULT_NOT_APPROVED: HttpStatus.CONFLICT,
  FEEDBACK_RATE_LIMITED: HttpStatus.TOO_MANY_REQUESTS,
  FEEDBACK_MODERATION_NOT_ELIGIBLE: HttpStatus.CONFLICT,
  FEEDBACK_MODERATION_REASON_REQUIRED: HttpStatus.UNPROCESSABLE_ENTITY,
  FEEDBACK_MODERATION_REASON_TOO_LONG: HttpStatus.UNPROCESSABLE_ENTITY,
  FEEDBACK_INVALIDATED: HttpStatus.CONFLICT,
};

@Catch()
export class ApiErrorFilter implements ExceptionFilter {
  /**
   * Turns an exception into the API error response returned to the caller.
   */
  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<RequestWithId>();
    const isDomainError = exception instanceof DomainError;
    const isInvalidDatabaseInput =
      typeof exception === 'object' &&
      exception !== null &&
      'code' in exception &&
      [
        '22P02',
        '22003',
        '22007',
        '22008',
      ].includes(String(exception.code));
    const isHttpException = exception instanceof HttpException;
    const code = isInvalidDatabaseInput
      ? 'VALIDATION_ERROR'
      : isDomainError
        ? exception.code
        : isHttpException &&
          exception.getStatus() === HttpStatus.NOT_FOUND
          ? 'ROUTE_NOT_FOUND'
          : isHttpException
            ? 'HTTP_ERROR'
            : 'INTERNAL_ERROR';
    const message = isInvalidDatabaseInput
      ? 'Format identitas atau nilai permintaan tidak valid.'
      : isDomainError
        ? exception.message
        : code === 'ROUTE_NOT_FOUND'
          ? 'Rute tidak ditemukan.'
          : 'Terjadi kesalahan pada layanan.';
    const status = isInvalidDatabaseInput
      ? HttpStatus.UNPROCESSABLE_ENTITY
      : isDomainError
        ? (statusByCode[code] ?? HttpStatus.UNPROCESSABLE_ENTITY)
        : isHttpException
          ? exception.getStatus()
          : HttpStatus.INTERNAL_SERVER_ERROR;

    const isPublicTracking = request.path.startsWith(
      '/api/v1/public/tracking',
    );
    response.status(status).json({
      error: {
        code,
        message,
        ...(!isPublicTracking ? {
          requestId: request.requestId ?? 'unknown',
        } : {}),
        ...(isDomainError && exception.details ? {
          details: exception.details,
        } : {}),
      },
    });
  }
}
