import {
  describe,
  expect,
  it,
} from 'vitest';
import type {
  ActorContext,
  CreateReportCommand,
} from '@sipfas/shared-types';
import { createInMemoryReportRuntime } from '../src/index.js';

/** Builds the actor context required by this test scenario. */
const actor = (
  role: ActorContext['role'],
  subject: string,
): ActorContext => ({
  authenticated: role !== 'PUBLIC',
  subject,
  role,
  scope: 'GLOBAL',
  requestId: `req-${role}`,
});
const command: CreateReportCommand = {
  idempotencyKey: 'workflow-report',
  categoryId: 'trotoar-rusak',
  description: 'Trotoar rusak dan membahayakan pejalan kaki.',
  address: 'Jl. Margonda Raya, Depok',
  latitude: -6.4,
  longitude: 106.82,
  reporter: {
    fullName: 'Pelapor Uji',
    phone: '081234567890',
    email: 'pelapor@example.com',
  },
  mediaIds: ['initial-photo'],
};

/** Prepares a test runtime with a report that has already been assigned. */
async function assignedRuntime() {
  const runtime = createInMemoryReportRuntime({
    clock: {
      /** Resolves now for report workflow. */
      now: () => '2026-09-16T04:00:00.000Z',
    },
  });
  const report = await runtime.service.execute(
    actor('PUBLIC', ''),
    command,
  );
  await runtime.admin.verify(actor(
    'ADMIN',
    'admin-1',
  ), report.report.reportId, {
    categoryId: command.categoryId,
    priority: 'TINGGI',
  });
  await runtime.admin.route(actor(
    'ADMIN',
    'admin-1',
  ), report.report.reportId, {
    departmentId: 'pupr',
    divisionId: 'jalan',
  });
  await runtime.admin.assign(actor(
    'ADMIN',
    'admin-1',
  ), report.report.reportId, {
    officerId: 'officer-1',
    targetCompletionAt: '2026-09-20T04:00:00.000Z',
  });
  return { runtime, reportId: report.report.reportId };
}

describe('ReportWorkflowService', () => {
  it((
    "completes the officer and supervisor workflow with ordered timeline " +
    "events"
  ), async () => {
    const { runtime, reportId } = await assignedRuntime();
    const officer = actor('OFFICER', 'officer-1');
    await runtime.workflow.startInspection(
      officer,
      reportId,
      'inspect-1',
    );
    await runtime.workflow.startHandling(
      officer,
      reportId,
      'handle-1',
    );
    const submitted = await runtime.workflow.submitWork(officer, reportId, {
      idempotencyKey: 'submit-1',
      resultNote: 'Trotoar sudah dirapikan dan aman.',
      media: [{
        mediaId: 'after-1',
        phase: 'AFTER',
        sortOrder: 1,
      }],
    });
    expect(submitted.status).toBe('MENUNGGU_VERIFIKASI_HASIL');
    const submissionId = submitted.workSubmissions[0]!.submissionId;
    const completed = await runtime.workflow.reviewWork(
      actor('SUPERVISOR', 'supervisor-1'),
      submissionId,
      {
        decision: 'APPROVE',
        note: 'Sesuai.',
        idempotencyKey: 'approve-1',
      },
    );
    expect(completed.status).toBe('SELESAI');
    expect(completed.completedAt).toBe('2026-09-16T04:00:00.000Z');
    expect(
      completed.timeline.map((event) => event.sequenceNo),
    ).toEqual(
      [...completed.timeline.map(
        (event) => event.sequenceNo,
      )].sort((a, b) => a - b),
    );
  });

  it(
    'rejects work without After evidence and cross-officer access',
    async () => {
      const { runtime, reportId } = await assignedRuntime();
      await expect(
        runtime.workflow.officerDetail(
          actor('OFFICER', 'officer-2'),
          reportId,
        ),
      ).rejects.toMatchObject({ code: 'ACCESS_FORBIDDEN' });
      const officerPayload = await runtime.workflow.officerDetail(
        actor('OFFICER', 'officer-1'),
        reportId,
      );
      const supervisorPayload = await runtime.workflow.supervisorDetail(
        actor('SUPERVISOR', 'supervisor-1'),
        reportId,
      );
      expect(
        JSON.stringify(officerPayload),
      ).not.toContain('pelapor@example.com');
      expect(
        JSON.stringify(supervisorPayload),
      ).not.toContain('081234567890');
      await expect(
        runtime.workflow.startInspection(
          actor('ADMIN', 'admin-1'),
          reportId,
          'wrong-role',
        ),
      ).rejects.toMatchObject({ code: 'ACCESS_FORBIDDEN' });
      const officer = actor('OFFICER', 'officer-1');
      await runtime.workflow.startInspection(
        officer,
        reportId,
        'inspect-2',
      );
      await runtime.workflow.startHandling(
        officer,
        reportId,
        'handle-2',
      );
      await expect(
        runtime.workflow.submitWork(officer, reportId, {
          idempotencyKey: 'submit-2',
          resultNote: 'Selesai.',
          media: [],
        }),
      ).rejects.toMatchObject({
        code: 'AFTER_EVIDENCE_REQUIRED',
      });
    },
  );

  it('limits process evidence to three photos', async () => {
    const { runtime, reportId } = await assignedRuntime();
    const officer = actor('OFFICER', 'officer-1');
    await runtime.workflow.startInspection(
      officer,
      reportId,
      'inspect-process-limit',
    );
    await runtime.workflow.startHandling(
      officer,
      reportId,
      'handle-process-limit',
    );
    await expect(
      runtime.workflow.submitWork(officer, reportId, {
        idempotencyKey: 'submit-process-limit',
        resultNote: 'Dokumentasi lengkap.',
        media: [
          {
            mediaId: 'process-1',
            phase: 'PROCESS',
            sortOrder: 1,
          },
          {
            mediaId: 'process-2',
            phase: 'PROCESS',
            sortOrder: 2,
          },
          {
            mediaId: 'process-3',
            phase: 'PROCESS',
            sortOrder: 3,
          },
          {
            mediaId: 'process-4',
            phase: 'PROCESS',
            sortOrder: 4,
          },
          {
            mediaId: 'after-process-limit',
            phase: 'AFTER',
            sortOrder: 1,
          },
        ],
      }),
    ).rejects.toMatchObject({
      code: 'PROCESS_EVIDENCE_LIMIT',
    });
  });

  it(
    'keeps old submissions immutable when a repair is resubmitted',
    async () => {
      const { runtime, reportId } = await assignedRuntime();
      const officer = actor('OFFICER', 'officer-1');
      await runtime.workflow.startInspection(
        officer,
        reportId,
        'inspect-3',
      );
      await runtime.workflow.startHandling(
        officer,
        reportId,
        'handle-3',
      );
      const first = await runtime.workflow.submitWork(officer, reportId, {
        idempotencyKey: 'submit-3',
        resultNote: 'Versi pertama.',
        media: [{
          mediaId: 'after-v1',
          phase: 'AFTER',
          sortOrder: 1,
        }],
      });
      await runtime.workflow.reviewWork(
        actor('SUPERVISOR', 'supervisor-1'),
        first.workSubmissions[0]!.submissionId,
        {
          decision: 'REQUEST_REPAIR',
          note: 'Sisi kanan belum rapi.',
          idempotencyKey: 'repair-1',
        },
      );
      const second = await runtime.workflow.submitWork(officer, reportId, {
        idempotencyKey: 'submit-4',
        resultNote: 'Perbaikan sisi kanan selesai.',
        media: [{
          mediaId: 'after-v2',
          phase: 'AFTER',
          sortOrder: 1,
        }],
      });
      expect(second.workSubmissions).toHaveLength(2);
      expect(second.workSubmissions[1]!.supersedesSubmissionId).toBe(
        second.workSubmissions[0]!.submissionId,
      );
      expect(
        second.workSubmissions[0]!.resultNote,
      ).toBe('Versi pertama.');
    },
  );

  it(
    'accepts only one review and does not duplicate a replayed transition',
    async () => {
      const { runtime, reportId } = await assignedRuntime();
      const officer = actor('OFFICER', 'officer-1');
      await runtime.workflow.startInspection(
        officer,
        reportId,
        'inspect-4',
      );
      await runtime.workflow.startInspection(
        officer,
        reportId,
        'inspect-4',
      );
      await runtime.workflow.startHandling(
        officer,
        reportId,
        'handle-4',
      );
      const submitted = await runtime.workflow.submitWork(officer, reportId, {
        idempotencyKey: 'submit-5',
        resultNote: 'Pekerjaan selesai.',
        media: [{
          mediaId: 'after-v3',
          phase: 'AFTER',
          sortOrder: 1,
        }],
      });
      await expect(
        runtime.workflow.submitWork(officer, reportId, {
          idempotencyKey: 'submit-5',
          resultNote: 'Isi berbeda.',
          media: [{
            mediaId: 'after-v3',
            phase: 'AFTER',
            sortOrder: 1,
          }],
        }),
      ).rejects.toMatchObject({
        code: 'STATE_TRANSITION_CONFLICT',
      });
      const submissionId = submitted.workSubmissions[0]!.submissionId;
      const supervisor = actor('SUPERVISOR', 'supervisor-1');
      await runtime.workflow.reviewWork(supervisor, submissionId, {
        decision: 'APPROVE',
        idempotencyKey: 'approve-4',
      });
      await expect(
        runtime.workflow.reviewWork(supervisor, submissionId, {
          decision: 'APPROVE',
          idempotencyKey: 'approve-again',
        }),
      ).rejects.toMatchObject({
        code: 'STATE_TRANSITION_CONFLICT',
      });
      expect(
        runtime.unitOfWork
          .getAuditEntries()
          .filter(
            (entry) => entry.action === 'FIELD_INSPECTION_STARTED',
          ),
      ).toHaveLength(1);
      expect(
        runtime.unitOfWork
          .getAuditEntries()
          .filter((entry) => entry.action === 'WORK_RESULT_APPROVED'),
      ).toHaveLength(1);
    },
  );
});
