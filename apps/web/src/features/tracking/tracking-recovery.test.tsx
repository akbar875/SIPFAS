// @vitest-environment jsdom
import React, { useState } from 'react';
import {
  afterEach,
  beforeEach,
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
import * as api from '../../api';
import { TrackingPage } from './tracking-page';

const report: api.PublicReport = {
  reportId: 'recovery-test',
  reportNumber: 'LP-2026-000001',
  categoryId: 'jalan-berlubang',
  status: 'MENUNGGU_VERIFIKASI',
  createdAt: '2026-11-02T00:00:00Z',
  address: 'Jalan Margonda, Depok',
  description: 'Jalan berlubang di depan kantor.',
  notifications: [],
  milestones: [],
  initialMedia: [],
  finalRepairMedia: [],
  exceptions: [],
  feedbackEligibility: {
    allowed: false,
    reason: 'REPORT_NOT_COMPLETED',
  },
  latitude: -6.4,
  longitude: 106.8,
  mediaCount: 0,
  updatedAt: '2026-11-02T00:00:00Z',
  followUps: [],
  timeline: [],
  workDocumentation: [],
  feedback: null,
};

/** Renders page with the inputs needed by the test. */
function Page() {
  const [
    current,
    setCurrent,
  ] = useState<api.PublicReport | null>(null);
  const [ticket, setTicket] = useState('');
  const [error, setError] = useState<string | null>(null);
  return (
    <TrackingPage
      report={current}
      setReport={setCurrent}
      ticket={ticket}
      setTicket={setTicket}
      error={error}
      setError={setError}
      loading={false}
      lookup={() => {}}
      goHome={() => {}}
      language="id"
      themeToggle={null}
      recoveryLink={null}
      onRecoveryLinkResolved={() => {}}
    />
  );
}

beforeEach(() => {
  vi.stubEnv('DEV', true);
  vi.spyOn(api, 'getFollowUpEligibility').mockResolvedValue({
    data: {
      allowed: true,
      cooldownHours: 24,
      lastSubmittedAt: null,
      nextEligibleAt: null,
      serverNow: '2026-11-02T00:00:00Z',
      reason: null,
    },
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe('contact recovery opens the report', () => {
  it.each(['EMAIL', 'PHONE'] as const)(
    'opens ticket details immediately for %s',
    async (channel) => {
      const open = vi
        .spyOn(api, 'openTrackingReportByContact')
        .mockResolvedValue({ data: { report } });
      const send = vi.spyOn(api, 'startTrackingRecoveryLink');
      const scroll = vi.fn();
      Object.defineProperty(Element.prototype, 'scrollIntoView', {
        configurable: true,
        value: scroll,
      });
      render(<Page />);
      if (channel === 'PHONE')
        fireEvent.change(screen.getByLabelText('Cari menggunakan'), {
          target: { value: channel },
        });
      const contact = channel === 'EMAIL'
        ? 'aq@gmail.com'
        : '08123456789';
      fireEvent.change(
        screen.getByLabelText(
          channel === 'EMAIL'
            ? 'Email'
            : 'Nomor telepon atau WhatsApp',
        ),
        { target: { value: contact } },
      );
      fireEvent.click(
        screen.getByRole('button', {
          name: 'Buka laporan saya',
        }),
      );
      expect(
        await screen.findByRole(
          'heading',
          { name: report.reportNumber },
        ),
      ).toBeTruthy();
      expect(screen.getByText(report.description)).toBeTruthy();
      expect(screen.getByText(report.address!)).toBeTruthy();
      expect(open).toHaveBeenCalledWith({ channel, contact });
      expect(send).not.toHaveBeenCalled();
      await waitFor(() => expect(scroll).toHaveBeenCalled());
      delete (Element.prototype as Partial<Element>).scrollIntoView;
    },
  );

  it('lets the reporter choose between matching reports', async () => {
    const candidate = {
      selectionId: report.reportNumber,
      reportNumber: report.reportNumber,
      categoryId: report.categoryId,
      createdAt: report.createdAt,
      status: report.status,
    };
    const open = vi
      .spyOn(api, 'openTrackingReportByContact')
      .mockResolvedValueOnce({
        data: {
          candidates: [
            candidate,
            {
              ...candidate,
              selectionId: 'LP-2026-000002',
              reportNumber: 'LP-2026-000002',
            },
          ],
        },
      })
      .mockResolvedValueOnce({ data: { report } });
    render(<Page />);
    fireEvent.change(
      screen.getByLabelText('Email'),
      { target: { value: 'aq@gmail.com' } },
    );
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Buka laporan saya',
      }),
    );
    fireEvent.click(
      await screen.findByRole(
        'button',
        { name: new RegExp(report.reportNumber) },
      ),
    );
    expect(
      await screen.findByRole(
        'heading',
        { name: report.reportNumber },
      ),
    ).toBeTruthy();
    expect(open).toHaveBeenLastCalledWith({
      channel: 'EMAIL',
      contact: 'aq@gmail.com',
      reportNumber: report.reportNumber,
    });
  });

  it(
    'shows an error for an unmatched contact without opening a report',
    async () => {
      vi.spyOn(api, 'openTrackingReportByContact').mockRejectedValue(
        new Error('Laporan tidak ditemukan atau kontak tidak cocok.'),
      );
      render(<Page />);
      fireEvent.change(screen.getByLabelText('Email'), {
        target: { value: 'missing@gmail.com' },
      });
      fireEvent.click(
        screen.getByRole('button', {
          name: 'Buka laporan saya',
        }),
      );
      expect(await screen.findByRole('alert')).toHaveProperty(
        'textContent',
        'Laporan tidak ditemukan atau kontak tidak cocok.',
      );
      expect(
        screen.queryByRole('heading', {
          name: report.reportNumber,
        }),
      ).toBeNull();
    },
  );

  it('keeps verified link recovery in production builds', async () => {
    vi.stubEnv('DEV', false);
    const open = vi.spyOn(api, 'openTrackingReportByContact');
    const send = vi
      .spyOn(api, 'startTrackingRecoveryLink')
      .mockResolvedValue(
        {
          data: {
            challengeId: 'test',
            message: 'Periksa email Anda.',
          },
        },
      );
    render(<Page />);
    fireEvent.change(
      screen.getByLabelText('Email'),
      { target: { value: 'aq@gmail.com' } },
    );
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Kirim tautan pemulihan',
      }),
    );
    await waitFor(() => expect(send).toHaveBeenCalledOnce());
    expect(
      await screen.findByText('Periksa email Anda.'),
    ).toBeTruthy();
    expect(open).not.toHaveBeenCalled();
  });
});
