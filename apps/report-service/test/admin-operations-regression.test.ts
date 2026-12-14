import {
  describe,
  expect,
  it,
} from 'vitest';
import {
  createInMemoryReportRuntime,
  DynamicAssignmentService,
  defaultDynamicResources,
  evaluateResourceEligibility,
} from '../src/index.js';
import type { ActorContext } from '@sipfas/shared-types';
import { randomUUID } from 'node:crypto';
/** Builds the actor context required by this test scenario. */
const actor = (
  role: ActorContext['role'],
  subject: string,
  scope = 'GLOBAL',
): ActorContext => ({
  authenticated: role !== 'PUBLIC',
  role,
  subject,
  scope,
  requestId: randomUUID(),
});
const admin = actor('ADMIN', 'admin');
const command = {
  idempotencyKey: 'regression',
  categoryId: 'jalan-berlubang',
  description: 'Jalan berlubang memerlukan perbaikan.',
  address: 'Jl. Pengujian Depok',
  latitude: -6.4,
  longitude: 106.8,
  reporter: {
    fullName: 'Warga Uji',
    phone: '08123456789',
    email: 'warga@test.local',
  },
  mediaIds: ['photo'],
};
describe('admin operational regressions', () => {
  it(
    'filters over the whole queue before pagination and searches addresses',
    async () => {
      const runtime = createInMemoryReportRuntime();
      const first = await runtime.service.execute(
        actor('PUBLIC', 'public'),
        command,
      );
      await runtime.admin.verify(admin, first.report.reportId, {
        categoryId: command.categoryId,
        priority: 'TINGGI',
      });
      for (let index = 0; index < 25; index++)
        await runtime.service.execute(actor('PUBLIC', 'public'), {
          ...command,
          idempotencyKey: `queue-${index}`,
        });
      const page = await runtime.admin.listForRole(admin, {
        page: 1,
        pageSize: 20,
        focus: 'high-priority',
      });
      expect(page.total).toBe(1);
      expect(page.items[0]?.reportId).toBe(first.report.reportId);
      expect(
        (
          await runtime.admin.listForRole(admin, {
            page: 2,
            pageSize: 20,
            search: 'Jl. Pengujian',
          })
        ).items,
      ).toHaveLength(6);
    },
  );
  it(
    'restores workstreams and idempotency after recreating the ' +
      'assignment service',
    async () => {
      const runtime = createInMemoryReportRuntime();
      const created = await runtime.service.execute(
        actor('PUBLIC', 'public'),
        command,
      );
      await runtime.admin.verify(admin, created.report.reportId, {
        categoryId: command.categoryId,
        priority: 'SEDANG',
      });
      const agencies = [
        {
          agencyId: 'pupr',
          agencyName: 'PUPR',
          divisionId: 'jalan',
        },
      ];
      const routed = await runtime.dynamicAssignment.route(
        admin,
        created.report.reportId,
        agencies,
        'route-restart',
      );
      const restarted = new DynamicAssignmentService(
        runtime.unitOfWork,
        {
          /** Resolves now for admin operations regression. */
          now: () => new Date().toISOString(),
        },
        { next: randomUUID },
        defaultDynamicResources,
      );
      await restarted.hydrate();
      expect(
        restarted.listWorkstreams(admin, created.report.reportId),
      ).toEqual(
        routed,
      );
      expect(
        await restarted.route(
          admin,
          created.report.reportId,
          agencies,
          'route-restart',
        ),
      ).toEqual(routed);
    },
  );
  it((
    "rolls back state and projections when saving the workflow snapshot " +
    "fails"
  ), async () => {
    const runtime = createInMemoryReportRuntime();
    const created = await runtime.service.execute(
      actor('PUBLIC', 'public'),
      command,
    );
    await runtime.admin.verify(admin, created.report.reportId, {
      categoryId: command.categoryId,
      priority: 'SEDANG',
    });
    const broken = new DynamicAssignmentService(
      {
        /** Executes admin operations regression data for the caller. */
        execute: (work) =>
          runtime.unitOfWork.execute((tx) =>
            work({
              ...tx,
              dynamicState: {
                /**
                 * Loads admin operations regression data for the caller.
                 */
                load: async () => ({}),
                /**
                 * Saves admin operations regression data for the caller.
                 */
                save: async () => {
                  throw new Error('storage failure');
                },
              },
            }),
          ),
      },
      {
        /** Resolves now for admin operations regression. */
        now: () => new Date().toISOString(),
      },
      { next: randomUUID },
    );
    await expect(
      broken.route(
        admin,
        created.report.reportId,
        [{
          agencyId: 'pupr',
          agencyName: 'PUPR',
          divisionId: 'jalan',
        }],
        'broken',
      ),
    ).rejects.toThrow('storage failure');
    expect(
      broken.listWorkstreams(admin, created.report.reportId),
    ).toEqual([]);
    expect(
      (await runtime.admin.get(
        admin,
        created.report.reportId,
      )).status,
    ).toBe(
      'TERVERIFIKASI',
    );
  });
  it(
    'publishes assignment reads only after the durable state commits',
    async () => {
      const runtime = createInMemoryReportRuntime();
      const created = await runtime.service.execute(
        actor('PUBLIC', 'public'),
        command,
      );
      await runtime.admin.verify(admin, created.report.reportId, {
        categoryId: command.categoryId,
        priority: 'SEDANG',
      });
      let release!: () => void;
      let saving!: () => void;
      const paused = new Promise<void>((resolve) => {
        release = resolve;
      });
      const reachedSave = new Promise<void>((resolve) => {
        saving = resolve;
      });
      const service = new DynamicAssignmentService(
        {
          /** Executes admin operations regression data for the caller. */
          execute: (work) =>
            runtime.unitOfWork.execute((tx) =>
              work({
                ...tx,
                dynamicState: {
                  /**
                   * Loads admin operations regression data for the caller.
                   */
                  load: async () => ({}),
                  /**
                   * Saves admin operations regression data for the caller.
                   */
                  save: async () => {
                    saving();
                    await paused;
                  },
                },
              }),
            ),
        },
        {
          /** Resolves now for admin operations regression. */
          now: () => new Date().toISOString(),
        },
        { next: randomUUID },
      );
      const pending = service.route(
        admin,
        created.report.reportId,
        [{
          agencyId: 'pupr',
          agencyName: 'PUPR',
          divisionId: 'jalan',
        }],
        'publication-test',
      );
      await reachedSave;
      expect(
        service.listWorkstreams(admin, created.report.reportId),
      ).toEqual([]);
      release();
      await pending;
      expect(
        service.listWorkstreams(admin, created.report.reportId),
      ).toHaveLength(1);
    },
  );
  it(
    'denies old assignments when an officer has no scope or moves to ' +
      'another agency',
    async () => {
      const runtime = createInMemoryReportRuntime();
      const created = await runtime.service.execute(
        actor('PUBLIC', 'public'),
        command,
      );
      await runtime.admin.verify(admin, created.report.reportId, {
        categoryId: command.categoryId,
        priority: 'SEDANG',
      });
      const streams = await runtime.dynamicAssignment.route(
        admin,
        created.report.reportId,
        [{
          agencyId: 'pupr',
          agencyName: 'PUPR',
          divisionId: 'jalan',
        }],
        'scope-route',
      );
      await runtime.dynamicAssignment.assignInspection(
        actor(
          'SUPERVISOR',
          'supervisor',
          'pupr',
        ),
        streams[0]!.workstreamId,
        ['resource-dimas'],
        'scope-inspection',
      );
      const unscoped = {
        ...actor('OFFICER', 'officer-dimas'),
        scope: null,
      };
      expect(
        runtime.dynamicAssignment.hasScopedReportAccess(
          unscoped,
          created.report.reportId,
        ),
      ).toBe(false);
      expect(() =>
        runtime.dynamicAssignment.listWorkstreams(
          unscoped,
          created.report.reportId,
        ),
      ).toThrow();
      await expect(
        runtime.dynamicAssignment.startInspection(
          unscoped,
          streams[0]!.workstreamId,
          'scope-null',
        ),
      ).rejects.toMatchObject({ code: 'ACCESS_FORBIDDEN' });
      await expect(
        runtime.dynamicAssignment.startInspection(
          actor(
            'OFFICER',
            'officer-dimas',
            'dishub',
          ),
          streams[0]!.workstreamId,
          'scope-other',
        ),
      ).rejects.toMatchObject({ code: 'ACCESS_FORBIDDEN' });
      expect(
        runtime.dynamicAssignment.listWorkstreams(
          actor(
            'OFFICER',
            'officer-dimas',
            'dishub',
          ),
          created.report.reportId,
        ),
      ).toEqual([]);
    },
  );
  it(
    'does not count qualifications before their start date or after expiry',
    () => {
      const resource = structuredClone(defaultDynamicResources[0]!);
      const requirement = {
        requiredHeadcount: 1,
        estimatedDurationMinutes: 60,
        workZone: null,
        equipmentNote: null,
        submittedBy: 'inspector',
        submittedAt: '2026-10-20T00:00:00Z',
        requiredSkills: [
          {
            skillId: 'road_repair',
            minimumLevel: 'QUALIFIED' as const,
            requiredCount: 1,
            required: true,
          },
        ],
      };
      const now = Date.parse('2026-10-20T00:00:00Z');
      expect(
        evaluateResourceEligibility(
          resource,
          requirement,
          'pupr',
          now,
        ).eligible,
      ).toBe(true);
      resource.skills = resource.skills.map((skill) => ({
        ...skill,
        validFrom: '2027-01-01T00:00:00Z',
      }));
      expect(
        evaluateResourceEligibility(
          resource,
          requirement,
          'pupr',
          now,
        ).eligible,
      ).toBe(false);
      resource.skills = resource.skills.map((skill) => ({
        ...skill,
        validFrom: '2026-01-01T00:00:00Z',
        validUntil: '2026-10-19T00:00:00Z',
      }));
      expect(
        evaluateResourceEligibility(
          resource,
          requirement,
          'pupr',
          now,
        ).eligible,
      ).toBe(false);
    },
  );
  it(
    'records and resolves scoped escalations without changing the ' +
      'underlying work state',
    async () => {
      const runtime = createInMemoryReportRuntime();
      const created = await runtime.service.execute(
        actor('PUBLIC', 'public'),
        command,
      );
      const id = created.report.reportId;
      await runtime.admin.verify(admin, id, {
        categoryId: command.categoryId,
        priority: 'SEDANG',
      });
      await runtime.admin.route(admin, id, {
        departmentId: 'pupr',
        divisionId: 'jalan',
      });
      const supervisor = actor(
        'SUPERVISOR',
        'supervisor',
        'pupr',
      );
      await runtime.admin.changeEscalation(
        supervisor,
        id,
        'Perlu koordinasi anggaran internal.',
        false,
      );
      expect(
        (
          await runtime.admin.listForRole(supervisor, {
            page: 1,
            pageSize: 20,
            focus: 'escalation',
          })
        ).total,
      ).toBe(1);
      expect((await runtime.admin.get(admin, id)).status).toBe(
        'DIALIHKAN_KE_INSTANSI',
      );
      await expect(
        runtime.admin.changeEscalation(
          actor(
            'OFFICER',
            'officer',
            'pupr',
          ),
          id,
          'Catatan dari petugas.',
          true,
        ),
      ).rejects.toMatchObject({ code: 'ACCESS_FORBIDDEN' });
      await expect(
        runtime.admin.changeEscalation(
          actor(
            'SUPERVISOR',
            'other',
            'dishub',
          ),
          id,
          'Keputusan dari dinas lain.',
          true,
        ),
      ).rejects.toMatchObject({ code: 'ACCESS_FORBIDDEN' });
      await expect(
        runtime.admin.changeEscalation(
          supervisor,
          id,
          'Mengajukan eskalasi kedua.',
          false,
        ),
      ).rejects.toMatchObject({
        code: 'STATE_TRANSITION_CONFLICT',
      });
      await runtime.admin.changeEscalation(
        admin,
        id,
        'Koordinasi selesai, lanjutkan pekerjaan.',
        true,
      );
      expect(
        (
          await runtime.admin.listForRole(supervisor, {
            page: 1,
            pageSize: 20,
            focus: 'escalation',
          })
        ).total,
      ).toBe(0);
      expect(
        (await runtime.admin.escalation(
          supervisor,
          id,
        )).escalation?.resolution,
      ).toBe('Koordinasi selesai, lanjutkan pekerjaan.');
      expect(
        JSON.stringify(await runtime.publicTracking.execute(id)),
      ).not.toContain('anggaran internal');
    },
  );
  it(
    'keeps retries separate for different officers and different ' +
      'participation actions',
    async () => {
      const runtime = createInMemoryReportRuntime();
      const created = await runtime.service.execute(
        actor('PUBLIC', 'public'),
        command,
      );
      await runtime.admin.verify(admin, created.report.reportId, {
        categoryId: command.categoryId,
        priority: 'SEDANG',
      });
      const stream = (
        await runtime.dynamicAssignment.route(
          admin,
          created.report.reportId,
          [{
            agencyId: 'pupr',
            agencyName: 'PUPR',
            divisionId: 'jalan',
          }],
          'same-key-route',
        )
      )[0]!;
      const supervisor = actor(
        'SUPERVISOR',
        'supervisor',
        'pupr',
      );
      const dimas = actor(
        'OFFICER',
        'officer-dimas',
        'pupr',
      );
      const andi = actor(
        'OFFICER',
        'officer-andi',
        'pupr',
      );
      await runtime.dynamicAssignment.assignInspection(
        supervisor,
        stream.workstreamId,
        ['resource-dimas'],
        'same-key-inspection',
      );
      await runtime.dynamicAssignment.startInspection(
        dimas,
        stream.workstreamId,
        'same-key-start',
      );
      await runtime.dynamicAssignment.submitAssessment(
        dimas,
        stream.workstreamId,
        {
          requiredHeadcount: 2,
          estimatedDurationMinutes: 60,
          workZone: null,
          equipmentNote: null,
          requiredSkills: [],
        },
        'same-key-assessment',
      );
      const crew = (
        await runtime.dynamicAssignment.formCrew(
          supervisor,
          stream.workstreamId,
          {
            resourceIds: ['resource-dimas', 'resource-andi'],
            picResourceId: 'resource-dimas',
            instructionNote: null,
            underStaffingReason: null,
          },
          'same-key-crew',
        )
      ).crew!;
      await runtime.dynamicAssignment.acknowledge(
        dimas,
        crew.crewId,
        'shared-client-key',
      );
      await runtime.dynamicAssignment.acknowledge(
        andi,
        crew.crewId,
        'shared-client-key',
      );
      expect(
        runtime.dynamicAssignment
          .getWorkstream(supervisor, stream.workstreamId)
          .crew!.members.every(
            (member) => member.participation.status === 'ACKNOWLEDGED',
          ),
      ).toBe(true);
      await runtime.dynamicAssignment.startParticipation(
        dimas,
        crew.crewId,
        'shared-client-key',
      );
      expect(
        runtime.dynamicAssignment
          .getWorkstream(supervisor, stream.workstreamId)
          .crew!.members.find(
            (member) => member.userId === dimas.subject,
          )
          ?.participation.status,
      ).toBe('ACTIVE');
    },
  );
});
