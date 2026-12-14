// @vitest-environment jsdom
import React, { useState, type ReactNode } from 'react';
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
  ReportPageV2,
  type PublicReportPageForm,
} from './report-page';

vi.mock('motion/react', () => ({
  /** Renders animate presence with the inputs needed by the test. */
  AnimatePresence: ({
    children,
  }: { children: ReactNode }) => children,
  motion: { div: 'div' },
  /** Manages reduced motion. */
  useReducedMotion: () => true,
}));
vi.mock('../../../api', () => ({
  getPublicCatalog: vi.fn().mockResolvedValue({
    categories: [{
      id: 'jalan-berlubang',
      name: 'Jalan berlubang',
    }],
    allowCustomCategories: false,
    pilot: null,
  }),
  uploadPublicMedia: vi.fn(),
}));
afterEach(cleanup);
const form: PublicReportPageForm = {
  fullName: 'Penguji',
  phone: '08123456789',
  email: 'test@example.test',
  consent: true,
  categoryId: 'jalan-berlubang',
  customCategory: '',
  files: [],
  mediaIds: [],
  latitude: -6.4,
  longitude: 106.8,
  locationConfirmed: true,
  geocodeStatus: 'MANUAL',
  address: 'Jalan Pengujian, Depok',
  locationDetail: 'Di depan lokasi pengujian',
  description: 'Kerusakan untuk pengujian review.',
};
describe('report review confirmation', () => {
  it(
    'requires a separate click on submit after advancing from ' +
      'description to review',
    async () => {
      const submit = vi.fn(
        (event: React.FormEvent) => event.preventDefault(),
      );
      /** Renders harness with the inputs needed by the test. */
      function Harness() {
        const [step, setStep] = useState<1 | 2 | 3 | 4 | 5 | 6>(5);
        return (
          <ReportPageV2
            step={step}
            form={form}
            error={null}
            setError={() => {}}
            submitting={false}
            updateForm={() => {}}
            nextStep={() => setStep(6)}
            previousStep={() => setStep(5)}
            submit={submit}
            goHome={() => {}}
            language="id"
            themeToggle={null}
          />
        );
      }
      render(<Harness />);
      fireEvent.click(
        screen.getByRole('button', { name: 'Lanjut' }),
      );
      expect(
        screen.getByRole('heading', {
          name: 'Review laporan',
        }),
      ).toBeTruthy();
      expect(submit).not.toHaveBeenCalled();
      fireEvent.click(
        screen.getByRole('button', { name: 'Kirim laporan' }),
      );
      expect(submit).toHaveBeenCalledOnce();
    },
  );
});
