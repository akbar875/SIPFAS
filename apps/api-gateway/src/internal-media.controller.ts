import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request } from 'express';
import { AdminSessionService } from '@sipfas/identity-service';
import {
  AdminReportService,
  DynamicAssignmentService,
  ReportWorkflowService,
} from '@sipfas/report-service';
import {
  ValidateAndStoreMediaService,
  type MediaPurpose,
} from '@sipfas/media-service';
import {
  DomainError,
  NotFoundError,
  ValidationError,
} from '@sipfas/shared-types';
import {
  internalActor,
  readBodyRecord,
  requiredBodyString,
} from './admin-auth.js';
import {
  ObservabilityMetrics,
} from './observability/observability.metrics.js';
import {
  SlidingWindowRateLimiter,
} from './request-rate-limiter.js';

const workPurposes: readonly MediaPurpose[] = [
  'WORK_BEFORE',
  'WORK_PROGRESS',
  'WORK_AFTER',
];
const workMediaUploadLimiter = new SlidingWindowRateLimiter(
  30,
  10 * 60 * 1000,
);

@Controller('internal/media')
export class InternalMediaController {
  /** Provides the services used by the internal media endpoints. */
  constructor(
    private readonly media: ValidateAndStoreMediaService,
    private readonly identity: AdminSessionService,
    private readonly reports: AdminReportService,
    private readonly workflow: ReportWorkflowService,
    private readonly dynamicAssignments: DynamicAssignmentService,
    private readonly metrics: ObservabilityMetrics,
  ) {}

  /** Reads internal media through its HTTP endpoint. */
  @Get('reports/:reportId/media/:mediaId')
  async read(
    @Req() request: Request,
    @Param('reportId') reportId: string,
    @Param('mediaId') mediaId: string,
  ) {
    const actor = internalActor(request, this.identity);
    const report =
      actor.role === 'ADMIN'
        ? await this.reports.get(actor, reportId)
        : actor.role === 'OFFICER'
          ? await this.workflow.officerDetail(actor, reportId)
          : await this.workflow.supervisorDetail(actor, reportId);
    // Hanya media yang tercatat pada laporan atau submission yang boleh
    // dibaca.
    const linked =
      report.mediaIds.includes(mediaId) ||
      report.workSubmissions.some((submission) =>
        submission.media.some((item) => item.mediaId === mediaId),
      ) ||
      this.dynamicAssignments.hasMediaAccess(
        actor,
        reportId,
        mediaId,
      );
    if (!linked) throw new NotFoundError(
      'Media laporan tidak ditemukan.',
    );
    const object = await this.media.read(mediaId);
    if (!object) throw new NotFoundError(
      'Media laporan tidak ditemukan.',
    );
    this.metrics.recordMediaInspect('work', 'success');
    return {
      mimeType: object.mimeType,
      bytesBase64: Buffer.from(object.bytes).toString('base64'),
    };
  }

  /** Uploads internal media through its HTTP endpoint. */
  @Post()
  @UseInterceptors(FileInterceptor('file', {
    limits: { fileSize: 5 * 1024 * 1024 + 1, files: 1, fields: 1 },
  }))
  async upload(
    @Req() request: Request,
    @Body() value: unknown,
    @UploadedFile() file?: {
      buffer: Buffer;
      mimetype: string;
      originalname: string;
    },
  ) {
    const actor = internalActor(request, this.identity);
    if (actor.role !== 'OFFICER')
      throw new DomainError(
        'ACCESS_FORBIDDEN',
        'Hanya petugas yang dapat mengunggah dokumentasi pekerjaan.',
      );
    if (!workMediaUploadLimiter.consume(actor.subject!))
      throw new DomainError(
        'REQUEST_RATE_LIMITED',
        'Terlalu banyak upload. Coba lagi beberapa menit.',
      );
    const body = readBodyRecord(value);
    const purpose = requiredBodyString(
      body,
      'purpose',
    ) as MediaPurpose;
    if (!workPurposes.includes(purpose))
      throw new ValidationError(
        'Tujuan media pekerjaan tidak valid.',
      );
    const fileName = file?.originalname ??
      requiredBodyString(body, 'fileName');
    const result = await this.media.execute(
      {
        purpose,
        mimeType: file?.mimetype ?? requiredBodyString(body, 'mimeType'),
        originalExtension: fileName.includes('.')
          ? fileName.slice(fileName.lastIndexOf('.')).toLowerCase()
          : '',
        bytes: file?.buffer ??
          decodeBase64(requiredBodyString(body, 'bytesBase64')),
      },
      actor.subject,
    );
    this.metrics.recordMediaUpload(purpose.toLowerCase(), 'success');
    return { mediaId: result.mediaId };
  }
}

/** Decodes base64. */
function decodeBase64(value: string): Uint8Array {
  if (
    value.length > 7_000_000 || !/^[A-Za-z0-9+/]*={0,2}$/.test(value)
  )
    throw new ValidationError('Isi media tidak valid.');
  const bytes = Buffer.from(value, 'base64');
  if (bytes.length < 1) throw new ValidationError(
    'Isi media tidak valid.',
  );
  return new Uint8Array(bytes);
}
