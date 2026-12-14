import {
  Body,
  Controller,
  Post,
  Req,
} from '@nestjs/common';
import {
  DomainError,
  ValidationError,
} from '@sipfas/shared-types';
import {
  ValidateAndStoreMediaService,
  type MediaPurpose,
} from '@sipfas/media-service';
import type { Request } from 'express';
import {
  requestClientKey,
  SlidingWindowRateLimiter,
} from './request-rate-limiter.js';
import {
  ObservabilityMetrics,
} from './observability/observability.metrics.js';
import { WorkflowDirectory } from './workflow-directory.js';

const purposes: readonly MediaPurpose[] = ['REPORT_INITIAL'];
const publicMediaLimiter = new SlidingWindowRateLimiter(
  30,
  10 * 60 * 1000,
);

/** Records public media data for the caller. */
function record(value: unknown): Record<string, unknown> {
  if (
    typeof value !== 'object' || value === null || Array.isArray(value)
  )
    throw new ValidationError('Body media tidak valid.');
  return value as Record<string, unknown>;
}

/** Validates a required string value. */
function requiredString(value: unknown, field: string) {
  if (typeof value !== 'string' || !value.trim())
    throw new ValidationError(`${field} wajib diisi.`);
  return value.trim();
}

/** Decodes base64. */
function decodeBase64(value: string): Uint8Array {
  if (
    value.length > 7_000_000 || !/^[A-Za-z0-9+/]*={0,2}$/.test(value)
  )
    throw new ValidationError('Isi media tidak valid.');
  try {
    const bytes = Buffer.from(value, 'base64');
    if (bytes.length < 1) throw new Error('empty');
    return new Uint8Array(bytes);
  } catch {
    throw new ValidationError('Isi media tidak valid.');
  }
}

@Controller('public/media')
export class PublicMediaController {
  /** Provides the services used by the public media endpoints. */
  constructor(
    private readonly media: ValidateAndStoreMediaService,
    private readonly metrics: ObservabilityMetrics,
    private readonly directory: WorkflowDirectory = new WorkflowDirectory(),
  ) {}

  /** Uploads public media through its HTTP endpoint. */
  @Post()
  async upload(
    @Req() request: Request,
    @Body() value: unknown,
  ) {
    if (!(await this.directory.intakeOpen()))
      throw new DomainError(
        'PUBLIC_INTAKE_CLOSED',
        'Penerimaan laporan publik belum dibuka atau gate rilis belum lengkap.',
      );
    if (!publicMediaLimiter.consume(requestClientKey(request))) {
      this.metrics.recordMediaUpload(
        'report_initial',
        'rate_limited',
      );
      throw new DomainError(
        'REQUEST_RATE_LIMITED',
        'Terlalu banyak upload. Coba lagi beberapa menit.',
      );
    }
    const body = record(value);
    const purpose = requiredString(
      body.purpose,
      'purpose',
    ) as MediaPurpose;
    if (!purposes.includes(purpose))
      throw new DomainError(
        'MEDIA_PURPOSE_INVALID',
        'Tujuan media tidak valid.',
      );
    const mimeType = requiredString(body.mimeType, 'mimeType');
    const fileName = requiredString(body.fileName, 'fileName');
    const extension = fileName.includes('.')
      ? fileName.slice(fileName.lastIndexOf('.')).toLowerCase()
      : '';
    const stored = await this.media.execute({
      purpose,
      mimeType,
      originalExtension: extension,
      bytes: decodeBase64(
        requiredString(body.bytesBase64, 'bytesBase64'),
      ),
    });
    this.metrics.recordMediaUpload('report_initial', 'success');
    return { mediaId: stored.mediaId };
  }
}
