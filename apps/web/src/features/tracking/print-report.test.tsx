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
  waitFor,
} from '@testing-library/react';
import { PublicReportDetailPanel } from './tracking-page';
import type { PublicReport } from '../../api';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
describe('public print summary', () => {
  it(
    'prints the public projection and treats report descriptions as text',
    async () => {
      const print = vi.spyOn(
        window,
        'print',
      ).mockImplementation(() => {});
      const description = '<img src=x onerror=alert(1)> Kondisi fasilitas.';
      const report: PublicReport = {
        reportId: 'print-test',
        reportNumber: 'LP-TEST-000001',
        categoryId: 'jalan-berlubang',
        status: 'MENUNGGU_VERIFIKASI',
        createdAt: '2026-10-21T00:00:00Z',
        address: 'Lokasi uji',
        description,
        notifications: [],
        milestones: [],
        initialMedia: [],
        finalRepairMedia: [],
        latitude: -6.4,
        longitude: 106.8,
        mediaCount: 0,
        updatedAt: '2026-10-21T00:00:00Z',
        followUps: [],
        timeline: [],
        workDocumentation: [],
        exceptions: [],
        feedback: null,
        feedbackEligibility: {
          allowed: false,
          reason: 'REPORT_NOT_COMPLETED',
        },
      };
      const { container } = render(
        <PublicReportDetailPanel
          report={report}
          language="id"
          onSessionExpired={() => {}}
        />,
      );
      expect(screen.getByText(description)).toBeTruthy();
      expect(container.querySelector('img')).toBeNull();
      fireEvent.click(
        screen.getByRole('button', { name: 'Cetak ringkasan' }),
      );
      await waitFor(() => expect(print).toHaveBeenCalledOnce());
      expect(
        container.querySelector(
          '.public-report-detail',
        )?.getAttribute('data-printed-at'),
      ).toBeTruthy();
    },
  );
});
