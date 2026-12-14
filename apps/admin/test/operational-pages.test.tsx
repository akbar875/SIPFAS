// @vitest-environment jsdom
import React from 'react';
import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import {
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import RecapPage from '../src/app/(workspace)/recap/page';
import NotificationsPage from '../src/app/(workspace)/notifications/page';
import * as api from '../src/lib/api-client';

vi.mock('../src/lib/api-client', () => ({
  getAdminSession: vi.fn(),
  getRecapRange: vi.fn(),
  getAdminNotifications: vi.fn(),
  markAdminNotificationRead: vi.fn(),
  markAllAdminNotificationsRead: vi.fn(),
}));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});
/** Shows operational pages data for the caller. */
function show(component: React.ReactNode) {
  const client = new QueryClient(
    { defaultOptions: { queries: { retry: false } } },
  );
  return render(
    <QueryClientProvider
      client={client}
    >{component}</QueryClientProvider>,
  );
}

describe('operational page failures', () => {
  it((
    "does not display zero report statistics or enable export when recap " +
    "fails"
  ), async () => {
    vi.mocked(api.getAdminSession).mockResolvedValue({
      userId: 'admin',
      role: 'ADMIN',
      scope: 'GLOBAL',
    });
    vi.mocked(api.getRecapRange).mockRejectedValue(
      new Error('Rekap gagal dimuat.'),
    );
    show(<RecapPage />);
    await screen.findByText('Rekap gagal dimuat.');
    expect(screen.queryByText('Total laporan')).toBeNull();
    expect(
      (screen.getByRole(
        'button',
        { name: 'Export CSV' },
      ) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect(
      screen.getByRole('button', { name: 'Coba lagi' }),
    ).toBeTruthy();
  });

  it(
    'shows an error and keeps the report link available when marking ' +
      'a notification fails',
    async () => {
      vi.mocked(api.getAdminNotifications).mockResolvedValue({
        items: [
          {
            id: 'notification',
            type: 'REPORT_CREATED',
            title: 'Laporan baru',
            message: 'Laporan perlu diperiksa.',
            entityType: 'REPORT',
            entityId: 'report',
            href: '/admin/reports/report',
            createdAt: '2026-11-16T00:00:00Z',
            readAt: null,
          },
        ],
      });
      vi.mocked(api.markAdminNotificationRead).mockRejectedValue(
        new Error('Offline'),
      );
      show(<NotificationsPage />);
      fireEvent.click(
        await screen.findByRole('link', {
          name: 'Buka laporan',
        }),
      );
      await screen.findByText(
        'Notifikasi gagal ditandai dibaca. Periksa koneksi lalu coba lagi.',
      );
      expect(api.markAdminNotificationRead).toHaveBeenCalledWith(
        'notification',
        expect.anything(),
      );
      expect(
        screen.getByRole(
          'link',
          { name: 'Buka laporan' },
        ).getAttribute('href'),
      ).toBe('/admin/reports/report');
    },
  );
});
