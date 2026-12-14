import { createHash } from 'node:crypto';
import {
  ForbiddenError,
  type ActorContext,
  type CreateReportCommand,
  type EventEnvelope,
  NotFoundError,
  type PublicReportDto,
  type ReportLocationInput,
  ValidationError,
  DomainError,
} from '@sipfas/shared-types';
import {
  EventType,
  type ReportCreatedData,
} from '@sipfas/event-contracts';
import {
  Report,
  assertReportInvariant,
} from '../domain/report.js';
import { ReportPolicy } from '../domain/report-policy.js';
import type {
  Clock,
  IdGenerator,
  ReportNumberGenerator,
  ReportUnitOfWork,
  ReporterContactLookupHasher,
} from './ports.js';

export interface CreateReportResponse {
  report: ReturnType<Report['toPublicDto']>;
  eventId: string;
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Resolves location for for create report. */
function locationFor(command: CreateReportCommand): ReportLocationInput {
  return (
    command.location ?? {
      latitude: command.latitude,
      longitude: command.longitude,
      fullAddress: command.address ?? '',
      locationDetail: '',
    }
  );
}

/** Validates command. */
function validateCommand(command: CreateReportCommand): void {
  if (
    !command.idempotencyKey?.trim() ||
      command.idempotencyKey.length > 100
  ) {
    throw new ValidationError(
      'Idempotency-Key wajib diisi dan maksimal 100 karakter.',
    );
  }
  if (
    !command.categoryId ||
    command.categoryId.trim().length < 3 ||
    command.categoryId.length > 80 ||
    /[\p{Cc}<>]/u.test(command.categoryId)
  ) {
    throw new ValidationError('Kategori laporan wajib diisi.');
  }
  if (
    command.description.trim().length < 10 ||
    command.description.trim().length > 500
  ) {
    throw new ValidationError(
      'Deskripsi harus berisi 10 sampai 500 karakter.',
    );
  }
  const location = locationFor(command);
  if (
    !Number.isFinite(location.latitude) || !Number.isFinite(
      location.longitude,
    )
  ) {
    throw new ValidationError(
      'Koordinat laporan wajib berupa angka.',
    );
  }
  if (
    location.latitude < -90 ||
    location.latitude > 90 ||
    location.longitude < -180 ||
    location.longitude > 180
  ) {
    throw new ValidationError(
      'Koordinat laporan berada di luar rentang yang valid.',
    );
  }
  if (command.location) {
    if (
      location.fullAddress.trim().length < 10 ||
      location.fullAddress.trim().length > 500
    ) {
      throw new ValidationError(
        'Alamat lengkap harus berisi 10 sampai 500 karakter.',
      );
    }
    if (
      location.locationDetail.trim().length < 5 ||
      location.locationDetail.trim().length > 500
    ) {
      throw new ValidationError(
        'Detail lokasi harus berisi 5 sampai 500 karakter.',
      );
    }
  }
  if (
    command.mediaIds.length < 1 ||
    command.mediaIds.length > 5 ||
    new Set(command.mediaIds).size !== command.mediaIds.length
  ) {
    throw new ValidationError(
      'Laporan harus memiliki 1 sampai 5 media unik.',
    );
  }
  const reporter = command.reporter;
  if (
    reporter.fullName.trim().length < 2 ||
    reporter.fullName.trim().length > 100
  ) {
    throw new ValidationError('Nama lengkap pelapor tidak valid.');
  }
  if (!/^[+0-9 ()-]{8,30}$/.test(reporter.phone)) {
    throw new ValidationError('Nomor telepon pelapor tidak valid.');
  }
  if (
    !emailPattern.test(reporter.email) || reporter.email.length > 254
  ) {
    throw new ValidationError('Email pelapor tidak valid.');
  }
  if (command.address !== null && command.address.length > 500) {
    throw new ValidationError(
      'Alamat laporan maksimal 500 karakter.',
    );
  }
}

/** Produces a stable fingerprint for comparing repeated commands. */
function commandFingerprint(command: CreateReportCommand): string {
  const location = locationFor(command);
  return createHash('sha256')
    .update(
      JSON.stringify({
        categoryId: command.categoryId.trim(),
        description: command.description.trim(),
        location: {
          latitude: location.latitude,
          longitude: location.longitude,
          fullAddress: location.fullAddress.trim(),
          locationDetail: location.locationDetail.trim(),
          geocodeStatus: location.geocodeStatus ?? 'MANUAL',
        },
        reporter: {
          fullName: command.reporter.fullName.trim(),
          phone: command.reporter.phone.trim(),
          email: command.reporter.email.trim().toLowerCase(),
        },
        mediaIds: [...command.mediaIds],
      }),
    )
    .digest('hex');
}

export class CreateReportService {
  private readonly idempotencyTails = new Map<string, Promise<void>>();

  /** Initializes the dependencies and starting state for create report. */
  constructor(
    private readonly unitOfWork: ReportUnitOfWork,
    private readonly ids: IdGenerator,
    private readonly reportNumbers: ReportNumberGenerator,
    private readonly clock: Clock,
    private readonly policy: ReportPolicy,
    private readonly contactLookupHasher?: ReporterContactLookupHasher,
  ) {}

  /**
   * Membuat laporan publik dan menulis data, idempotency record, audit,
   * serta outbox event
   * dalam satu boundary transaksi.
   */
  async execute(
    actor: ActorContext,
    command: CreateReportCommand,
  ): Promise<CreateReportResponse> {
    this.policy.assertCanCreate(actor);
    validateCommand(command);
    const fingerprint = commandFingerprint(command);

    return this.withIdempotencyLock(command.idempotencyKey, () =>
      this.unitOfWork.execute(async (transaction) => {
        const previous = await transaction.idempotency.findByKey(
          command.idempotencyKey,
        );
        if (previous) {
          assertIdempotencyMatches(
            previous.fingerprint,
            fingerprint,
          );
          return {
            report: previous.response,
            eventId: `replayed:${previous.reportId}`,
          };
        }

        const now = this.clock.now();
        const location = locationFor(command);
        const report = Report.create({
          id: this.ids.next(),
          reportNumber: await this.reportNumbers.next(),
          categoryId: command.categoryId,
          description: command.description.trim(),
          address: location.fullAddress.trim() || null,
          locationDetail: location.locationDetail.trim(),
          geocodeStatus: location.geocodeStatus ?? 'MANUAL',
          latitude: location.latitude,
          longitude: location.longitude,
          reporter: {
            fullName: command.reporter.fullName.trim(),
            phone: command.reporter.phone.trim(),
            email: command.reporter.email.trim().toLowerCase(),
          },
          mediaIds: [...command.mediaIds],
          now,
        });
        assertReportInvariant(report.toSnapshot());

        const response = report.toPublicDto();
        const eventId = this.ids.next();
        const event: EventEnvelope<ReportCreatedData> = {
          eventId,
          eventType: EventType.REPORT_CREATED,
          occurredAt: now,
          source: 'report-service',
          correlationId: actor.requestId,
          data: {
            reportId: response.reportId,
            reportNumber: response.reportNumber,
            categoryId: response.categoryId,
            status: 'MENUNGGU_VERIFIKASI',
          },
        };

        await transaction.reports.save(report);
        if (this.contactLookupHasher) {
          await transaction.reporterContacts.save({
            reportId: response.reportId,
            emailLookupHash: this.contactLookupHasher.hashEmail(
              report.toSnapshot().reporter.email,
            ),
            phoneLookupHash: this.contactLookupHasher.hashPhone(
              report.toSnapshot().reporter.phone,
            ),
          });
        }
        await transaction.idempotency.save({
          key: command.idempotencyKey,
          reportId: response.reportId,
          fingerprint,
          response,
        });
        await transaction.outbox.append(event);
        await transaction.audit.append({
          eventId: this.ids.next(),
          actorId: actor.subject,
          actorRole: actor.role,
          action: 'REPORT_CREATED',
          resourceType: 'REPORT',
          resourceId: response.reportId,
          requestId: actor.requestId,
          createdAt: now,
          previousState: null,
          nextState: report.status,
          result: 'BERHASIL',
        });
        await transaction.timeline.append({
          eventId: this.ids.next(),
          reportId: response.reportId,
          sequenceNo: await transaction.timeline.nextSequence(
            response.reportId,
          ),
          type: 'REPORT_CREATED',
          label: 'Laporan dibuat',
          note: null,
          occurredAt: now,
        });

        return { report: response, eventId };
      }),
    );
  }

  /**
   * Dipakai gateway sebelum validasi media agar retry yang sah tetap
   * idempotent.
   */
  async findIdempotentReplay(
    command: CreateReportCommand,
  ): Promise<CreateReportResponse | null> {
    validateCommand(command);
    const fingerprint = commandFingerprint(command);
    return this.withIdempotencyLock(command.idempotencyKey, () =>
      this.unitOfWork.execute(async (transaction) => {
        const previous = await transaction.idempotency.findByKey(
          command.idempotencyKey,
        );
        if (!previous) return null;
        assertIdempotencyMatches(previous.fingerprint, fingerprint);
        return {
          report: previous.response,
          eventId: `replayed:${previous.reportId}`,
        };
      }),
    );
  }

  /** Runs with idempotency lock. */
  private async withIdempotencyLock<T>(
    key: string,
    work: () => Promise<T>,
  ): Promise<T> {
    const previous = this.idempotencyTails.get(key) ??
      Promise.resolve();
    let release!: () => void;
    const current = new Promise<void>((resolve) => {
      release = resolve;
    });
    this.idempotencyTails.set(key, current);
    await previous;
    try {
      return await work();
    } finally {
      release();
      if (this.idempotencyTails.get(key) === current)
        this.idempotencyTails.delete(key);
    }
  }

  /** Returns public. */
  async getPublic(reportId: string): Promise<PublicReportDto> {
    return this.unitOfWork.execute(async (transaction) => {
      const report = await transaction.reports.findById(reportId);
      if (!report) throw new NotFoundError(
        'Laporan tidak ditemukan.',
      );
      return report.toPublicDto();
    });
  }
}

/** Rejects values that fail the idempotency matches check. */
function assertIdempotencyMatches(
  previousFingerprint: string,
  currentFingerprint: string,
): void {
  if (previousFingerprint !== currentFingerprint) {
    throw new DomainError(
      'IDEMPOTENCY_CONFLICT',
      'Idempotency-Key sudah digunakan untuk data yang berbeda.',
    );
  }
}

/** Rejects values that fail the internal actor check. */
export function assertInternalActor(actor: ActorContext): void {
  if (!actor.authenticated || actor.role === 'PUBLIC') {
    throw new ForbiddenError();
  }
}
