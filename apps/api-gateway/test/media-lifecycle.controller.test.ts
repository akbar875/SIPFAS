import sharp from 'sharp';
import {
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import type { Request } from 'express';
import type {
  AdminSessionService,
} from '@sipfas/identity-service';
import type {
  DynamicAssignmentService,
  ReportWorkflowService,
} from '@sipfas/report-service';
import type {
  WorkflowNotificationConsumer,
} from '@sipfas/notification-service';
import {
  InMemoryPrivateObjectStorage,
  ValidateAndStoreMediaService,
} from '@sipfas/media-service';
import {
  DynamicAssignmentController,
} from '../src/dynamic-assignment.controller.js';
import {
  ReportWorkflowController,
} from '../src/report-workflow.controller.js';
import {
  InternalMediaController,
} from '../src/internal-media.controller.js';
import {
  ObservabilityMetrics,
} from '../src/observability/observability.metrics.js';

const request = {
  /** Reads the requested HTTP header for validation or correlation. */
  header: () => undefined,
} as unknown as Request;
const actor = {
  authenticated: true,
  subject: 'media-lifecycle-officer',
  role: 'OFFICER',
  scope: 'pupr',
  requestId: 'test',
};
const identity = {
  /** Checks the request’s credentials before it is handled. */
  authenticate: () => actor,
} as unknown as AdminSessionService;
const notifications = {} as WorkflowNotificationConsumer;
const image = {
  purpose: 'WORK_AFTER' as const,
  mimeType: 'image/jpeg',
  originalExtension: '.jpg',
  bytes: await sharp(
    {
      create: {
        width: 2,
        height: 2,
        channels: 3,
        background: '#69836a',
      },
    },
  )
    .jpeg()
    .toBuffer(),
};

describe('work evidence lifecycle at API boundary', () => {
  it.each(['legacy', 'dynamic'])(
    'retains committed %s work evidence beyond temporary upload expiry',
    async (mode) => {
      let now = Date.parse('2026-10-21T00:00:00Z');
      const media = new ValidateAndStoreMediaService(
        new InMemoryPrivateObjectStorage(),
        undefined,
        () => now,
      );
      const photo = await media.execute(image, actor.subject);
      if (mode === 'legacy') {
        const workflow = {
          submitWork: vi.fn().mockResolvedValue(
            { reportNumber: 'LP-test', timeline: [] },
          ),
        } as unknown as ReportWorkflowService;
        const controller = new ReportWorkflowController(
          workflow,
          identity,
          media,
          notifications,
          new ObservabilityMetrics(),
        );
        await controller.submitWork(request, 'report', 'work-key', {
          resultNote: 'Pekerjaan selesai',
          media: [{
            mediaId: photo.mediaId,
            phase: 'AFTER',
            sortOrder: 0,
          }],
        });
      } else {
        const assignments = {
          updateProcessSlot: vi.fn().mockResolvedValue(
            { reportId: 'report' },
          ),
        } as unknown as DynamicAssignmentService;
        const controller = new DynamicAssignmentController(
          assignments,
          identity,
          notifications,
          media,
        );
        await controller.updateProcessSlot(request, 'stream', '3', 'slot-key', {
          mediaIds: [photo.mediaId],
        });
      }
      now += 25 * 60 * 60 * 1000;
      expect(await media.cleanupExpiredTemporaryUploads()).toBe(0);
      expect(await media.read(photo.mediaId)).not.toBeNull();
    },
  );

  it(
    'limits uploads per officer account before allocating storage',
    async () => {
      const execute = vi.fn().mockResolvedValue(
        { mediaId: 'test-photo' },
      );
      const media = {
        execute,
      } as unknown as ValidateAndStoreMediaService;
      const controller = new InternalMediaController(
        media,
        identity,
        {} as never,
        {} as never,
        {} as never,
        new ObservabilityMetrics(),
      );
      const body = {
        purpose: 'WORK_AFTER',
        mimeType: 'image/jpeg',
        fileName: 'work.jpg',
        bytesBase64: Buffer.from(image.bytes).toString('base64'),
      };
      for (let i = 0; i < 30; i++) await controller.upload(
        request,
        body,
      );
      await expect(
        controller.upload(request, body),
      ).rejects.toMatchObject({
        code: 'REQUEST_RATE_LIMITED',
      });
      expect(execute).toHaveBeenCalledTimes(30);
    },
  );
});
