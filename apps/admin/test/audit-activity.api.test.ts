import {
  describe,
  expect,
  it,
} from 'vitest';
import {
  buildSupervisorAuditQuery,
  type SupervisorAuditActivitiesQuery,
} from '../src/lib/api-client';

describe('Supervisor audit API client', () => {
  it('builds one allow-listed query contract without an internal host', () => {
    const query: SupervisorAuditActivitiesQuery = {
      page: 2,
      pageSize: 50,
      from: '2026-09-10',
      to: '2026-09-16',
      reportNumber: 'LP-2026-000001',
      eventCode: 'WORK_APPROVED',
      actorRole: 'SUPERVISOR',
      result: 'BERHASIL',
    };

    expect(buildSupervisorAuditQuery(query)).toBe(
      'page=2&pageSize=50&from=2026-09-10&to=2026-09-16&reportNumber=LP' +
        '-2026-000001&eventCode=WORK_APPROVED&actorRole=SUPERVISOR&result' +
        '=BERHASIL',
    );
    expect(
      buildSupervisorAuditQuery(query),
    ).not.toContain('localhost');
  });

  it('does not send empty optional filters', () => {
    expect(
      buildSupervisorAuditQuery({
        page: 1,
        pageSize: 20,
        reportNumber: '',
        eventCode: '',
      }),
    ).toBe('page=1&pageSize=20');
  });
});
