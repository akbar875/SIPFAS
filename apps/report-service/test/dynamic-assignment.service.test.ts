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
  scope: string | null = 'GLOBAL',
): ActorContext => ({
  authenticated: role !== 'PUBLIC',
  subject,
  role,
  scope,
  requestId: `req-${role}-${subject}`,
});

const command: CreateReportCommand = {
  idempotencyKey: 'dynamic-report',
  categoryId: 'jalan-rusak',
  description: 'Badan jalan berlubang dan perlu penanganan.',
  address: 'Jl. Margonda Raya, Depok',
  latitude: -6.4,
  longitude: 106.82,
  reporter: {
    fullName: 'Pelapor Dynamic',
    phone: '081234567890',
    email: 'dynamic@example.com',
  },
  mediaIds: ['initial-photo'],
};

/** Resolves routed runtime for dynamic assignment. */
async function routedRuntime(
  agencies = [
    {
      agencyId: 'pupr',
      agencyName: 'Dinas PUPR',
      divisionId: 'jalan',
    },
    {
      agencyId: 'dishub',
      agencyName: 'Dinas Perhubungan',
      divisionId: 'rambu',
    },
  ],
) {
  const runtime = createInMemoryReportRuntime({
    clock: {
      /** Resolves now for dynamic assignment. */
      now: () => '2026-09-16T04:00:00.000Z',
    },
  });
  const created = await runtime.service.execute(
    actor('PUBLIC', '', null),
    command,
  );
  const reportId = created.report.reportId;
  await runtime.admin.verify(actor('ADMIN', 'admin-1'), reportId, {
    categoryId: command.categoryId,
    priority: 'TINGGI',
  });
  await runtime.dynamicAssignment.route(
    actor('ADMIN', 'admin-1'),
    reportId,
    agencies,
    'route-dynamic-1',
  );
  return { runtime, reportId };
}

describe('DynamicAssignmentService', () => {
  it('seeds officers for every configured agency and division', () => {
    const runtime = createInMemoryReportRuntime();
    const resources = runtime.dynamicAssignment.listResources(
      actor(
        'SUPERVISOR',
        'supervisor-global',
        'GLOBAL',
      ),
    );
    const scopes = new Set(
      resources.map(
        (
          resource,
        ) => `${resource.agencyId}:${resource.organizationalUnitId}`,
      ),
    );
    expect(scopes).toEqual(
      new Set([
        'pupr:jalan',
        'pupr:drainase',
        'dishub:rambu',
        'dishub:penerangan',
        'dlh:taman',
        'dlh:kebersihan',
        'bpbd:darurat',
      ]),
    );
    expect(resources.length).toBeGreaterThanOrEqual(20);
  });

  it((
    "exposes a routed report to every Supervisor whose Dinas has a " +
    "workstream"
  ), async () => {
    const { runtime, reportId } = await routedRuntime();
    const dishubSupervisor = actor(
      'SUPERVISOR',
      'supervisor-dishub',
      'dishub',
    );

    const reports = await runtime.admin.listForRole(dishubSupervisor, {
      page: 1,
      pageSize: 20,
    });
    expect(
      reports.items.map((item) => item.reportId),
    ).toContain(reportId);
    await expect(
      runtime.workflow.supervisorDetail(dishubSupervisor, reportId),
    ).resolves.toMatchObject({ reportId });

    const unrelatedSupervisor = actor(
      'SUPERVISOR',
      'supervisor-bpbd',
      'bpbd',
    );
    expect(
      (
        await runtime.admin.listForRole(unrelatedSupervisor, {
          page: 1,
          pageSize: 20,
        })
      ).items,
    ).toHaveLength(0);
    await expect(
      runtime.workflow.supervisorDetail(
        unrelatedSupervisor,
        reportId,
      ),
    ).rejects.toMatchObject({ code: 'ACCESS_FORBIDDEN' });
  });

  it((
    "exposes inspection and crew assignments in the assigned officer " +
    "workspace"
  ), async () => {
    const { runtime, reportId } = await routedRuntime();
    const supervisor = actor(
      'SUPERVISOR',
      'supervisor-pupr',
      'pupr',
    );
    const officer = actor(
      'OFFICER',
      'officer-dimas',
      'pupr',
    );
    const workstreamId = runtime.dynamicAssignment.listWorkstreams(
      supervisor,
      reportId,
    )[0]!.workstreamId;

    await runtime.dynamicAssignment.assignInspection(
      supervisor,
      workstreamId,
      ['resource-dimas'],
      'inspection-dimas',
    );

    expect(
      (
        await runtime.admin.listForRole(
          officer,
          { page: 1, pageSize: 20 },
        )
      ).items.map((item) => item.reportId),
    ).toContain(reportId);
    await expect(
      runtime.workflow.officerDetail(officer, reportId),
    ).resolves.toMatchObject({
      reportId,
    });
    await expect(
      runtime.admin.dashboardForRole(officer),
    ).resolves.toMatchObject({
      activeTasks: 1,
    });
  });

  it(
    'implements two-stage assignment and keeps agency workstreams isolated',
    async () => {
      const { runtime, reportId } = await routedRuntime();
      const puprSupervisor = actor(
        'SUPERVISOR',
        'supervisor-pupr',
        'pupr',
      );
      const dishubSupervisor = actor(
        'SUPERVISOR',
        'supervisor-dishub',
        'dishub',
      );
      const workstreams = runtime.dynamicAssignment.listWorkstreams(
        puprSupervisor,
        reportId,
      );
      expect(workstreams).toHaveLength(1);
      expect(workstreams[0]!.agencyId).toBe('pupr');

      const workstreamId = workstreams[0]!.workstreamId;
      const candidates = runtime.dynamicAssignment.inspectionCandidates(
        puprSupervisor,
        workstreamId,
      );
      expect(
        candidates.map((item) => item.resourceId),
      ).toContain('resource-andi');
      await runtime.dynamicAssignment.assignInspection(
        puprSupervisor,
        workstreamId,
        ['resource-andi'],
        'inspection-assignment-1',
      );
      await runtime.dynamicAssignment.startInspection(
        actor(
          'OFFICER',
          'officer-andi',
          'pupr',
        ),
        workstreamId,
        'inspection-start-1',
      );
      await runtime.dynamicAssignment.submitAssessment(
        actor(
          'OFFICER',
          'officer-andi',
          'pupr',
        ),
        workstreamId,
        {
          requiredHeadcount: 2,
          estimatedDurationMinutes: 2_880,
          workZone: 'depok',
          requiredSkills: [
            {
              skillId: 'road_repair',
              minimumLevel: 'QUALIFIED',
              requiredCount: 2,
              required: true,
            },
          ],
          equipmentNote: null,
        },
        'assessment-1',
      );

      const recommendation = runtime.dynamicAssignment.crewRecommendation(
        puprSupervisor,
        workstreamId,
      );
      expect(
        recommendation.candidates.find(
          (item) => item.resource.resourceId === 'resource-fikri',
        )?.eligible,
      ).toBe(false);
      expect(recommendation.recommendedResourceIds).toHaveLength(2);
      expect(
        recommendation.recommendedResourceIds.every((id) =>
          recommendation.candidates.some(
            (
              candidate,
            ) => candidate.resource.resourceId === id &&
              candidate.eligible,
          ),
        ),
      ).toBe(true);
      expect(
        recommendation.candidates.find(
          (candidate) => candidate.resource.resourceId === 'resource-andi',
        )?.resource.assignmentsLast30Days,
      ).toBe(1);
      await runtime.dynamicAssignment.formCrew(
        puprSupervisor,
        workstreamId,
        {
          resourceIds: ['resource-andi', 'resource-dimas'],
          picResourceId: 'resource-andi',
          instructionNote: 'Kerjakan sisi timur terlebih dahulu.',
          underStaffingReason: null,
        },
        'crew-1',
      );

      await expect(
        Promise.resolve().then(() =>
          runtime.dynamicAssignment.getWorkstream(
            dishubSupervisor,
            workstreamId,
          ),
        ),
      ).rejects.toMatchObject({ code: 'ACCESS_FORBIDDEN' });
      const crew = runtime.dynamicAssignment.getWorkstream(
        puprSupervisor,
        workstreamId,
      ).crew!;
      expect(
        crew.members.find(
          (member) => member.resourceId === 'resource-andi',
        )
          ?.crewRole,
      ).toBe('PIC');
      expect(
        crew.members.every(
          (member) => member.participation.status === 'ASSIGNED',
        ),
      ).toBe(true);
    },
  );

  it(
    'requires independent PIC participation and three process slots ' +
      'before review',
    async () => {
      const { runtime, reportId } = await routedRuntime();
      const supervisor = actor(
        'SUPERVISOR',
        'supervisor-pupr',
        'pupr',
      );
      const officer = actor(
        'OFFICER',
        'officer-andi',
        'pupr',
      );
      const workstreamId = runtime.dynamicAssignment.listWorkstreams(
        supervisor,
        reportId,
      )[0]!.workstreamId;
      await runtime.dynamicAssignment.assignInspection(
        supervisor,
        workstreamId,
        ['resource-andi'],
        'inspection-assignment-2',
      );
      await runtime.dynamicAssignment.startInspection(
        officer,
        workstreamId,
        'inspection-start-2',
      );
      await runtime.dynamicAssignment.submitAssessment(
        officer,
        workstreamId,
        {
          requiredHeadcount: 1,
          estimatedDurationMinutes: 2_880,
          workZone: 'depok',
          requiredSkills: [
            {
              skillId: 'road_repair',
              minimumLevel: 'QUALIFIED',
              requiredCount: 1,
              required: true,
            },
          ],
          equipmentNote: null,
        },
        'assessment-2',
      );
      await runtime.dynamicAssignment.formCrew(
        supervisor,
        workstreamId,
        {
          resourceIds: ['resource-andi'],
          picResourceId: 'resource-andi',
          instructionNote: null,
          underStaffingReason: null,
        },
        'crew-2',
      );
      const crewId = runtime.dynamicAssignment.getWorkstream(
        supervisor,
        workstreamId,
      ).crew!.crewId;
      await runtime.dynamicAssignment.acknowledge(
        officer,
        crewId,
        'ack-2',
      );
      await expect(
        runtime.dynamicAssignment.startWork(
          officer,
          workstreamId,
          'work-start-before-participation',
        ),
      ).rejects.toMatchObject({
        code: 'PARTICIPATION_REQUIRED',
      });
      await runtime.dynamicAssignment.startParticipation(
        officer,
        crewId,
        'participation-start-2',
      );
      await runtime.dynamicAssignment.startWork(
        officer,
        workstreamId,
        'work-start-2',
      );
      await expect(
        runtime.dynamicAssignment.completeWork(
          officer,
          workstreamId,
          null,
          'complete-too-early',
        ),
      ).rejects.toMatchObject({
        code: 'PROCESS_SLOTS_INCOMPLETE',
      });
      for (const slot of [1, 2, 3])
        await runtime.dynamicAssignment.updateProcessSlot(
          officer,
          workstreamId,
          slot,
          [`media-${slot}-2`],
          `slot-${slot}-2`,
        );
      expect(
        runtime.dynamicAssignment.hasMediaAccess(
          officer,
          reportId,
          'media-3-2',
        ),
      ).toBe(true);
      expect(
        runtime.dynamicAssignment.hasMediaAccess(
          actor(
            'OFFICER',
            'officer-budi',
            'dishub',
          ),
          reportId,
          'media-3-2',
        ),
      ).toBe(false);
      await runtime.dynamicAssignment.completeWork(
        officer,
        workstreamId,
        null,
        'complete-2',
      );
      const approved = await runtime.dynamicAssignment.review(
        supervisor,
        workstreamId,
        'APPROVE',
        'Evidence lengkap.',
        'review-2',
      );
      expect(approved.phase).toBe('APPROVED');
    },
  );

  it(
    'rejects staffing exceptions that leave required high-priority ' +
      'skills uncovered',
    async () => {
      const { runtime, reportId } = await routedRuntime();
      const supervisor = actor(
        'SUPERVISOR',
        'supervisor-pupr',
        'pupr',
      );
      const officer = actor(
        'OFFICER',
        'officer-andi',
        'pupr',
      );
      const workstreamId = runtime.dynamicAssignment.listWorkstreams(
        supervisor,
        reportId,
      )[0]!.workstreamId;
      await runtime.dynamicAssignment.assignInspection(
        supervisor,
        workstreamId,
        ['resource-andi'],
        'inspection-assignment-shortage',
      );
      await runtime.dynamicAssignment.startInspection(
        officer,
        workstreamId,
        'inspection-start-shortage',
      );
      await runtime.dynamicAssignment.submitAssessment(
        officer,
        workstreamId,
        {
          requiredHeadcount: 4,
          estimatedDurationMinutes: 2_880,
          workZone: 'depok',
          requiredSkills: [
            {
              skillId: 'road_repair',
              minimumLevel: 'QUALIFIED',
              requiredCount: 4,
              required: true,
            },
          ],
          equipmentNote: null,
        },
        'assessment-shortage',
      );

      const input = {
        resourceIds: [
          'resource-andi',
          'resource-dimas',
          'resource-rizky',
        ],
        picResourceId: 'resource-andi',
        instructionNote: 'Tangani sesuai prioritas.',
        underStaffingReason: null,
      };
      await expect(
        runtime.dynamicAssignment.formCrew(
          supervisor,
          workstreamId,
          input,
          'crew-shortage-rejected',
        ),
      ).rejects.toMatchObject({
        code: 'CREW_SIZE_INSUFFICIENT',
      });
      await expect(
        runtime.dynamicAssignment.formCrew(
          supervisor,
          workstreamId,
          {
            ...input,
            underStaffingReason:
              'Satu petugas lain sedang menangani laporan darurat.',
          },
          'crew-shortage-approved',
        ),
      ).rejects.toMatchObject(
        { code: 'CREW_SKILL_COVERAGE_INCOMPLETE' },
      );
      expect(
        runtime.dynamicAssignment.listWorkstreams(
          supervisor,
          reportId,
        )[0]!.phase,
      ).toBe('WAITING_REPAIR_CREW');
    },
  );

  it(
    'completes a single dynamic Dinas and exposes its approved ' +
      'evidence publicly',
    async () => {
      const { runtime, reportId } = await routedRuntime([
        {
          agencyId: 'pupr',
          agencyName: 'Dinas PUPR',
          divisionId: 'jalan',
        },
      ]);
      const supervisor = actor(
        'SUPERVISOR',
        'supervisor-pupr',
        'pupr',
      );
      const officer = actor(
        'OFFICER',
        'officer-andi',
        'pupr',
      );
      const workstreamId = runtime.dynamicAssignment.listWorkstreams(
        supervisor,
        reportId,
      )[0]!.workstreamId;
      await runtime.dynamicAssignment.assignInspection(
        supervisor,
        workstreamId,
        ['resource-andi'],
        'inspection-single',
      );
      await runtime.dynamicAssignment.startInspection(
        officer,
        workstreamId,
        'inspection-single-start',
      );
      await runtime.dynamicAssignment.submitAssessment(
        officer,
        workstreamId,
        {
          requiredHeadcount: 1,
          estimatedDurationMinutes: 2_880,
          workZone: 'depok',
          requiredSkills: [
            {
              skillId: 'road_repair',
              minimumLevel: 'QUALIFIED',
              requiredCount: 1,
              required: true,
            },
          ],
          equipmentNote: 'Perbaikan satu titik.',
        },
        'assessment-single',
      );
      await runtime.dynamicAssignment.formCrew(
        supervisor,
        workstreamId,
        {
          resourceIds: ['resource-andi'],
          picResourceId: 'resource-andi',
          instructionNote: 'Kerjakan titik utama.',
          underStaffingReason: null,
        },
        'crew-single',
      );
      const crewId = runtime.dynamicAssignment.getWorkstream(
        supervisor,
        workstreamId,
      ).crew!.crewId;
      await runtime.dynamicAssignment.acknowledge(
        officer,
        crewId,
        'ack-single',
      );
      await runtime.dynamicAssignment.startParticipation(
        officer,
        crewId,
        'participation-single',
      );
      await runtime.dynamicAssignment.startWork(
        officer,
        workstreamId,
        'work-single',
      );
      await runtime.dynamicAssignment.updateProcessSlot(
        officer,
        workstreamId,
        1,
        ['before-single'],
        'slot-single-1',
      );
      await runtime.dynamicAssignment.updateProcessSlot(
        officer,
        workstreamId,
        2,
        ['process-single'],
        'slot-single-2',
      );
      await runtime.dynamicAssignment.updateProcessSlot(
        officer,
        workstreamId,
        3,
        ['after-single'],
        'slot-single-3',
      );
      await runtime.dynamicAssignment.completeWork(
        officer,
        workstreamId,
        null,
        'complete-single',
      );
      expect(
        (
          await runtime.admin.listForRole(supervisor, {
            page: 1,
            pageSize: 20,
            focus: 'verification',
          })
        ).items.map((item) => item.reportId),
      ).toContain(reportId);
      expect(
        (await runtime.admin.dashboardForRole(supervisor)).waitingResult,
      ).toBe(
        1,
      );
      await runtime.dynamicAssignment.review(
        supervisor,
        workstreamId,
        'APPROVE',
        'Bukti lengkap.',
        'review-single',
      );

      const publicReport = await runtime.publicTracking.execute(reportId);
      expect(publicReport.status).toBe('SELESAI');
      expect(
        publicReport.milestones.find(
          (milestone) => milestone.code === 'COMPLETED',
        )
          ?.occurredAt,
      ).toBeTruthy();
      expect(publicReport.finalRepairMedia).toMatchObject([
        {
          mediaId: 'after-single',
          relationship: 'FINAL_REPAIR',
        },
      ]);
      expect(
        publicReport.workDocumentation[0]?.review.status,
      ).toBe('APPROVED');
      await expect(
        runtime.publicTracking.getPublicMediaAccess(
          reportId,
          'after-single',
        ),
      ).resolves.toBe('FINAL_REPAIR');
      expect(
        await runtime.feedback.getEligibility(reportId),
      ).toMatchObject({
        allowed: true,
        reason: 'ALLOWED',
      });
      const feedback = await runtime.feedback.submit(reportId, {
        rating: 5,
        comment: 'Perbaikannya membantu.',
        allowPublicDisplay: true,
        idempotencyKey: 'dynamic-feedback',
        correlationId: 'dynamic-feedback-submit',
      });
      expect(feedback.feedback.rating).toBe(5);
      expect(
        (await runtime.publicTracking.execute(reportId)).feedback,
      ).toMatchObject({
        rating: 5,
        comment: 'Perbaikannya membantu.',
      });
    },
  );

  it(
    'does not complete the aggregate report while another required ' +
      'agency is active',
    async () => {
      const { runtime, reportId } = await routedRuntime();
      const supervisor = actor(
        'SUPERVISOR',
        'supervisor-pupr',
        'pupr',
      );
      const officer = actor(
        'OFFICER',
        'officer-andi',
        'pupr',
      );
      const workstreamId = runtime.dynamicAssignment.listWorkstreams(
        supervisor,
        reportId,
      )[0]!.workstreamId;
      await runtime.dynamicAssignment.assignInspection(
        supervisor,
        workstreamId,
        ['resource-andi'],
        'inspection-assignment-3',
      );
      await runtime.dynamicAssignment.startInspection(
        officer,
        workstreamId,
        'inspection-start-3',
      );
      await runtime.dynamicAssignment.submitAssessment(
        officer,
        workstreamId,
        {
          requiredHeadcount: 1,
          estimatedDurationMinutes: 2_880,
          workZone: 'depok',
          requiredSkills: [
            {
              skillId: 'road_repair',
              minimumLevel: 'QUALIFIED',
              requiredCount: 1,
              required: true,
            },
          ],
          equipmentNote: null,
        },
        'assessment-3',
      );
      await runtime.dynamicAssignment.formCrew(
        supervisor,
        workstreamId,
        {
          resourceIds: ['resource-andi'],
          picResourceId: 'resource-andi',
          instructionNote: null,
          underStaffingReason: null,
        },
        'crew-3',
      );
      const crewId = runtime.dynamicAssignment.getWorkstream(
        supervisor,
        workstreamId,
      ).crew!.crewId;
      await runtime.dynamicAssignment.acknowledge(
        officer,
        crewId,
        'ack-3',
      );
      await runtime.dynamicAssignment.startParticipation(
        officer,
        crewId,
        'participation-start-3',
      );
      await runtime.dynamicAssignment.startWork(
        officer,
        workstreamId,
        'work-start-3',
      );
      for (const slot of [1, 2, 3])
        await runtime.dynamicAssignment.updateProcessSlot(
          officer,
          workstreamId,
          slot,
          [`media-${slot}-3`],
          `slot-${slot}-3`,
        );
      await runtime.dynamicAssignment.completeWork(
        officer,
        workstreamId,
        null,
        'complete-3',
      );
      await runtime.dynamicAssignment.review(
        supervisor,
        workstreamId,
        'APPROVE',
        null,
        'review-3',
      );
      const report = await runtime.admin.get(
        actor('ADMIN', 'admin-1'),
        reportId,
      );
      expect(report.status).toBe('DIALIHKAN_KE_INSTANSI');
    },
  );
});
