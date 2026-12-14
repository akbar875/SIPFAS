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

class TestClock {
  /** Initializes the dependencies and starting state for test clock. */
  constructor(private value = '2026-09-17T04:00:00.000Z') {}
  /** Resolves now for test clock. */
  now(): string {
    return this.value;
  }
  /** Advances test clock data for the caller. */
  advance(milliseconds: number): void {
    this.value = new Date(
      Date.parse(this.value) + milliseconds,
    ).toISOString();
  }
}

/** Builds the actor context required by this test scenario. */
const actor = (
  role: ActorContext['role'],
  subject: string,
): ActorContext => ({
  authenticated: role !== 'PUBLIC',
  subject,
  role,
  scope: 'GLOBAL',
  requestId: `req-${role}-${subject}`,
});

const command: CreateReportCommand = {
  idempotencyKey: 'feedback-report',
  categoryId: 'jalan-berlubang',
  description: 'Lubang besar membahayakan pengguna jalan di sisi kiri.',
  address: 'Jl. Margonda Raya, Depok',
  latitude: -6.4,
  longitude: 106.82,
  reporter: {
    fullName: 'Pelapor Feedback',
    phone: '081234567890',
    email: 'feedback@example.com',
  },
  mediaIds: ['initial-feedback-photo'],
};

/**
 * Prepares a test runtime with a completed report that can receive
 * feedback.
 */
async function completedRuntime(clock = new TestClock()) {
  const runtime = createInMemoryReportRuntime({ clock });
  const created = await runtime.service.execute(
    actor('PUBLIC', 'anonymous'),
    command,
  );
  const reportId = created.report.reportId;
  await runtime.admin.verify(actor('ADMIN', 'admin-1'), reportId, {
    categoryId: command.categoryId,
    priority: 'TINGGI',
  });
  await runtime.admin.route(actor('ADMIN', 'admin-1'), reportId, {
    departmentId: 'pupr',
    divisionId: 'jalan',
  });
  await runtime.admin.assign(actor('ADMIN', 'admin-1'), reportId, {
    officerId: 'officer-1',
    targetCompletionAt: '2026-09-20T04:00:00.000Z',
  });
  await runtime.workflow.startInspection(
    actor('OFFICER', 'officer-1'),
    reportId,
    'feedback-inspection',
  );
  await runtime.workflow.startHandling(
    actor('OFFICER', 'officer-1'),
    reportId,
    'feedback-handling',
  );
  const submitted = await runtime.workflow.submitWork(
    actor('OFFICER', 'officer-1'),
    reportId,
    {
      idempotencyKey: 'feedback-work',
      resultNote: 'Jalan sudah diperbaiki dan aman digunakan.',
      media: [{
        mediaId: 'feedback-after',
        phase: 'AFTER',
        sortOrder: 1,
      }],
    },
  );
  await runtime.workflow.reviewWork(
    actor('SUPERVISOR', 'supervisor-1'),
    submitted.workSubmissions[0]!.submissionId,
    {
      decision: 'APPROVE',
      idempotencyKey: 'feedback-approve',
    },
  );
  return {
    runtime,
    reportId,
    clock,
  };
}

describe('PublicFeedbackService', () => {
  it(
    'allows one rating after an approved completion and replays the ' +
      'same idempotency key',
    async () => {
      const { runtime, reportId } = await completedRuntime();
      const first = await runtime.feedback.submit(reportId, {
        rating: 5,
        comment: 'Hasilnya sudah baik.',
        allowPublicDisplay: true,
        idempotencyKey: 'feedback-submit',
        correlationId: 'req-submit',
      });
      const replay = await runtime.feedback.submit(reportId, {
        rating: 5,
        comment: 'Hasilnya sudah baik.',
        allowPublicDisplay: true,
        idempotencyKey: 'feedback-submit',
        correlationId: 'req-submit-retry',
      });
      expect(replay.feedback).toEqual(first.feedback);
      await expect(
        runtime.feedback.submit(reportId, {
          rating: 4,
          comment: null,
          allowPublicDisplay: false,
          idempotencyKey: 'feedback-submit-other',
          correlationId: 'req-duplicate',
        }),
      ).rejects.toMatchObject(
        { code: 'FEEDBACK_ALREADY_SUBMITTED' },
      );
      expect(runtime.unitOfWork.getFeedbacks()).toHaveLength(1);
      expect(
        runtime.unitOfWork
          .getOutboxEvents()
          .some(
            (event) => event.eventType === 'PublicReportFeedbackSubmitted',
          ),
      ).toBe(true);
    },
  );

  it(
    'counts private ratings but publishes only consented comments',
    async () => {
      const { runtime, reportId } = await completedRuntime();
      const privateResult = await runtime.feedback.submit(reportId, {
        rating: 2,
        comment: 'Cukup baik.',
        allowPublicDisplay: false,
        idempotencyKey: 'private-feedback',
        correlationId: 'req-private',
      });
      expect(privateResult.feedback.allowPublicDisplay).toBe(false);
      const privateSummary = await runtime.feedback.getPublicSummary();
      expect(privateSummary.averageRating).toBe(2);
      expect(privateSummary.totalRatings).toBe(1);
      expect(privateSummary.testimonials).toHaveLength(0);
      await expect(
        runtime.feedback.moderate(
          actor('ADMIN', 'admin-1'),
          privateResult.feedback.feedbackId,
          'PUBLISH',
          null,
        ),
      ).rejects.toMatchObject(
        { code: 'FEEDBACK_MODERATION_NOT_ELIGIBLE' },
      );
    },
  );

  it(
    'keeps moderation independent from the average and allows safe ' +
      'low ratings on landing',
    async () => {
      const { runtime, reportId } = await completedRuntime();
      const result = await runtime.feedback.submit(reportId, {
        rating: 1,
        comment: 'Masih ada kendala.',
        allowPublicDisplay: true,
        idempotencyKey: 'low-feedback',
        correlationId: 'req-low',
      });
      expect(
        (await runtime.feedback.getPublicSummary()).testimonials,
      ).toHaveLength(
        0,
      );
      await runtime.feedback.moderate(
        actor('ADMIN', 'admin-1'),
        result.feedback.feedbackId,
        'PUBLISH',
        null,
      );
      const published = await runtime.feedback.getPublicSummary();
      expect(published.averageRating).toBe(1);
      expect(published.testimonials[0]).toMatchObject({
        rating: 1,
        comment: 'Masih ada kendala.',
        authorLabel: 'Anonim',
      });
      await runtime.feedback.moderate(
        actor('ADMIN', 'admin-1'),
        result.feedback.feedbackId,
        'HIDE',
        'Tidak relevan.',
      );
      const hidden = await runtime.feedback.getPublicSummary();
      expect(hidden.averageRating).toBe(1);
      expect(hidden.testimonials).toHaveLength(0);
    },
  );

  it(
    'validates eligibility and invalidates active feedback without ' +
      'deleting history',
    async () => {
      const clock = new TestClock();
      const runtime = createInMemoryReportRuntime({ clock });
      const created = await runtime.service.execute(
        actor('PUBLIC', 'anonymous'),
        command,
      );
      expect(
        await runtime.feedback.getEligibility(
          created.report.reportId,
        ),
      ).toMatchObject({
        allowed: false,
        reason: 'REPORT_NOT_COMPLETED',
      });
      const completed = await completedRuntime(clock);
      const result = await completed.runtime.feedback.submit(
        completed.reportId,
        {
          rating: 3,
          comment: 'Perlu dipantau.',
          allowPublicDisplay: true,
          idempotencyKey: 'reopen-feedback',
          correlationId: 'req-reopen',
        },
      );
      await completed.runtime.feedback.invalidateForReopen(
        completed.reportId,
        'req-reopen-flow',
      );
      expect(
        (await completed.runtime.feedback.getPublicSummary()).totalRatings,
      ).toBe(0);
      expect(
        completed.runtime.unitOfWork
          .getFeedbacks()
          .find(
            (item) => item.id === result.feedback.feedbackId,
          )?.feedbackStatus,
      ).toBe('INVALIDATED_BY_REOPEN');
    },
  );

  it('rejects invalid rating and comment values', async () => {
    const { runtime, reportId } = await completedRuntime();
    await expect(
      runtime.feedback.submit(reportId, {
        rating: 1.5,
        comment: null,
        allowPublicDisplay: false,
        idempotencyKey: 'invalid-rating',
        correlationId: 'req-invalid',
      }),
    ).rejects.toMatchObject({
      code: 'FEEDBACK_RATING_INVALID',
    });
    await expect(
      runtime.feedback.submit(reportId, {
        rating: 5,
        comment: 'baik',
        allowPublicDisplay: false,
        idempotencyKey: 'short-comment',
        correlationId: 'req-short',
      }),
    ).rejects.toMatchObject({
      code: 'FEEDBACK_COMMENT_TOO_SHORT',
    });
  });

  it((
    "can publish a consented rating even when the optional comment is " +
    "empty"
  ), async () => {
    const { runtime, reportId } = await completedRuntime();
    const result = await runtime.feedback.submit(reportId, {
      rating: 4,
      comment: null,
      allowPublicDisplay: true,
      idempotencyKey: 'rating-only',
      correlationId: 'req-rating-only',
    });
    expect(result.feedback.comment).toBeNull();
    expect(result.feedback.allowPublicDisplay).toBe(true);
    expect(
      (await runtime.feedback.getPublicSummary()).testimonials,
    ).toHaveLength(
      0,
    );
    await runtime.feedback.moderate(
      actor('ADMIN', 'admin-1'),
      result.feedback.feedbackId,
      'PUBLISH',
      null,
    );
    expect(
      (await runtime.feedback.getPublicSummary()).testimonials,
    ).toMatchObject([
      {
        rating: 4,
        comment: null,
        categoryLabel: 'Jalan berlubang',
        authorLabel: 'Anonim',
      },
    ]);
  });
});
