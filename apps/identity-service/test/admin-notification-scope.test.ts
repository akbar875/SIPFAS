import {
  describe,
  expect,
  it,
} from 'vitest';
import {
  AdminSessionService,
} from '../src/admin-session.service.js';

describe('Admin notification recipient scope', () => {
  it('targets only Admin users allowed to access the report department', () => {
    const identity = new AdminSessionService('test-secret');
    for (const user of [
      {
        id: 'global-admin',
        email: 'global@example.test',
        scope: 'GLOBAL',
      },
      {
        id: 'pupr-admin',
        email: 'pupr@example.test',
        scope: 'PUPR',
      },
      {
        id: 'dishub-admin',
        email: 'dishub@example.test',
        scope: 'DISHUB',
      },
    ]) {
      identity.registerDevelopmentAdmin({
        ...user,
        passwordHash: 'unused',
        role: 'ADMIN',
        scope: user.scope,
      });
    }
    identity.registerDevelopmentAdmin({
      id: 'supervisor',
      email: 'supervisor@example.test',
      passwordHash: 'unused',
      role: 'SUPERVISOR',
      scope: 'PUPR',
    });

    expect(
      identity.adminNotificationRecipients('PUPR').sort(),
    ).toEqual([
      'global-admin',
      'pupr-admin',
    ]);
    expect(
      identity.adminNotificationRecipients(null).sort(),
    ).toEqual([
      'dishub-admin',
      'global-admin',
      'pupr-admin',
    ]);
  });

  it(
    'broadcasts only to managers who can access the department and ' +
      'leaves officers to assignment notifications',
    () => {
      const identity = new AdminSessionService('test-secret');
      identity.registerDevelopmentAdmin({
        id: 'admin',
        email: 'admin@example.test',
        passwordHash: 'unused',
        role: 'ADMIN',
        scope: 'GLOBAL',
      });
      identity.registerDevelopmentAdmin({
        id: 'supervisor',
        email: 'supervisor@example.test',
        passwordHash: 'unused',
        role: 'SUPERVISOR',
        scope: 'PUPR',
      });
      identity.registerDevelopmentAdmin({
        id: 'officer',
        email: 'officer@example.test',
        passwordHash: 'unused',
        role: 'OFFICER',
        scope: 'PUPR',
      });

      expect(
        identity.dashboardNotificationRecipients(null).sort(),
      ).toEqual([
        'admin',
      ]);
      expect(
        identity.dashboardNotificationRecipients('PUPR').sort(),
      ).toEqual([
        'admin',
        'supervisor',
      ]);
      expect(
        identity.dashboardNotificationRecipients('DISHUB'),
      ).toEqual(['admin']);
    },
  );
});
