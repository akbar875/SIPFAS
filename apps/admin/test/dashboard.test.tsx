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
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import {
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import {
  AdminDashboard,
} from '../src/features/dashboard/admin-dashboard';
import { ReportQueue } from '../src/components/report-queue';
import * as api from '../src/lib/api-client';
import type { AdminDashboardDto } from '@sipfas/shared-types';

vi.mock('../src/lib/api-client', () => ({
  getAdminSession: vi.fn(),
  getAdminDashboard: vi.fn(),
  getSupervisorDashboard: vi.fn(),
  getOfficerDashboard: vi.fn(),
  getAdminFeedbackSummary: vi.fn(),
  getReportQueue: vi.fn(),
}));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.resetAllMocks();
});
const values: AdminDashboardDto = {
  totalReports: 10,
  waitingVerification: 0,
  unassigned: 0,
  overdue: 1,
  priorityHigh: 2,
  needsEscalation: 0,
  waitingResult: 3,
  activeTasks: 7,
  analytics: {
    generatedAt: '2026-11-16T01:00:00Z',
    reportsToday: 1,
    handling: 2,
    completed: 1,
    rejected: 0,
    routed: 0,
    pendingTasks: 4,
    historyTasks: 1,
    emergency: 0,
    reopened: 0,
    onTimePercent: null,
    averageCompletionDays: null,
    monthly: [],
    categories: [],
    statuses: [],
    latestReports: [],
  },
};
/** Renders dashboard. */
function renderDashboard() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={client}>
      <AdminDashboard />
    </QueryClientProvider>,
  );
}

describe('role dashboard', () => {
  it(
    'waits for the session and calls only the officer endpoint with ' +
      'distinct pending and history counts',
    async () => {
      let resolveSession!: (value: api.AdminSession) => void;
      vi.mocked(api.getAdminSession).mockReturnValue(
        new Promise((resolve) => {
          resolveSession = resolve;
        }),
      );
      vi.mocked(api.getOfficerDashboard).mockResolvedValue(values);
      const { container } = renderDashboard();
      expect(api.getAdminDashboard).not.toHaveBeenCalled();
      expect(api.getOfficerDashboard).not.toHaveBeenCalled();
      resolveSession(
        {
          userId: 'officer',
          role: 'OFFICER',
          scope: 'pupr',
        },
      );
      await screen.findByText('Tugas aktif');
      expect(api.getOfficerDashboard).toHaveBeenCalledOnce();
      expect(api.getAdminDashboard).not.toHaveBeenCalled();
      const pendingCard = [...container.querySelectorAll(
        '.admin-stat-card',
      )].find(
        (card) => card.textContent?.includes('Belum diproses'),
      );
      expect(
        pendingCard?.querySelector('strong')?.textContent,
      ).toBe('4');
      const history = [
        ...container.querySelectorAll('.admin-summary-lines > div'),
      ].find((row) => row.textContent?.includes('Riwayat tugas'));
      expect(history?.querySelector('b')?.textContent).toBe('1');
    },
  );

  it('offers retry when dashboard loading fails', async () => {
    vi.mocked(api.getAdminSession).mockResolvedValue({
      userId: 'supervisor',
      role: 'SUPERVISOR',
      scope: 'pupr',
    });
    vi.mocked(api.getSupervisorDashboard)
      .mockRejectedValueOnce(new Error('Network failed'))
      .mockResolvedValue(values);
    renderDashboard();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Coba lagi' }),
    );
    await waitFor(
      () => expect(screen.getByText('SLA tepat waktu')).toBeTruthy(),
    );
    expect(api.getSupervisorDashboard).toHaveBeenCalledTimes(2);
    expect(screen.getAllByText('—').length).toBe(2);
  });
});

describe('report queue refresh', () => {
  it('refreshes the active task list without manual navigation', async () => {
    vi.useFakeTimers();
    const queue = { items: [], page: 1, pageSize: 20, total: 0 };
    vi.mocked(api.getReportQueue).mockResolvedValue(queue);
    const client = new QueryClient();
    render(
      <QueryClientProvider client={client}>
        <ReportQueue initialFilter="active" />
      </QueryClientProvider>,
    );

    await act(async () => vi.advanceTimersByTimeAsync(1));
    expect(api.getReportQueue).toHaveBeenCalledOnce();

    await act(async () => vi.advanceTimersByTimeAsync(30_000));
    expect(api.getReportQueue).toHaveBeenCalledTimes(2);
    expect(api.getReportQueue).toHaveBeenLastCalledWith(
      1,
      '',
      'active',
      undefined,
    );
  });
});
