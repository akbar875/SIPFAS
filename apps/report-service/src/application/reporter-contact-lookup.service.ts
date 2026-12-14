import { createHmac } from 'node:crypto';
import type { ReportStatus } from '@sipfas/shared-types';
import type {
  ReportUnitOfWork,
  ReporterContactLookupHasher,
} from './ports.js';

export interface ReporterContactCandidate {
  reportId: string;
  reportNumber: string;
  categoryId: string;
  createdAt: string;
  status: ReportStatus;
}

/** Normalizes recovery email. */
export function normalizeRecoveryEmail(value: string): string {
  return value.trim().toLowerCase();
}

/** Normalizes recovery phone. */
export function normalizeRecoveryPhone(value: string): string {
  const digits = value.replace(/[^0-9+]/g, '');
  if (digits.startsWith('00')) return `+${digits.slice(2)}`;
  if (digits.startsWith('0')) return `+62${digits.slice(1)}`;
  return digits.startsWith('+') ? digits : `+${digits}`;
}

export class HmacReporterContactLookupHasher
  implements ReporterContactLookupHasher
{
  /**
   * Initializes the dependencies and starting state for HMAC reporter
   * contact lookup hasher.
   */
  constructor(private readonly secret: string) {
    if (!secret) throw new Error(
      'CONTACT_LOOKUP_HMAC_SECRET wajib dikonfigurasi.',
    );
  }

  /** Hashes email. */
  hashEmail(email: string): string {
    return createHmac('sha256', this.secret)
      .update(`email:${normalizeRecoveryEmail(email)}`)
      .digest('hex');
  }

  /** Hashes phone. */
  hashPhone(phone: string): string {
    return createHmac('sha256', this.secret)
      .update(`phone:${normalizeRecoveryPhone(phone)}`)
      .digest('hex');
  }
}

export class FindReportsByReporterContactService {
  /**
   * Initializes the dependencies and starting state for find reports by
   * reporter contact.
   */
  constructor(
    private readonly unitOfWork: ReportUnitOfWork,
    private readonly hasher: ReporterContactLookupHasher,
  ) {}

  /** Looks up find reports by reporter contact data for the caller. */
  async find(
    channel: 'EMAIL' | 'PHONE',
    contact: string,
  ): Promise<ReporterContactCandidate[]> {
    return this.unitOfWork.execute(async (transaction) => {
      const lookupHash =
        channel === 'EMAIL'
          ? this.hasher.hashEmail(contact)
          : this.hasher.hashPhone(contact);
      const reportIds = await transaction.reporterContacts.findReportIds(
        channel,
        lookupHash,
      );
      const candidates: ReporterContactCandidate[] = [];
      for (const reportId of reportIds) {
        const report = await transaction.reports.findById(reportId);
        if (!report) continue;
        candidates.push({
          reportId: report.id,
          reportNumber: report.reportNumber,
          categoryId: report.toPublicDto().categoryId,
          createdAt: report.toPublicDto().createdAt,
          status: report.status,
        });
      }
      return candidates.sort(
        (left, right) => right.createdAt.localeCompare(
          left.createdAt,
        ),
      );
    });
  }
}
