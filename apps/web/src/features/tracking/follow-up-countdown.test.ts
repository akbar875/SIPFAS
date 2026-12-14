import {
  describe,
  expect,
  it,
} from 'vitest';
import {
  formatFollowUpCountdown,
  getRemainingSeconds,
} from './follow-up-countdown.js';

describe('follow-up cooldown countdown', () => {
  it('normalizes 23 hours 59 minutes 31 seconds to 24 hours', () => {
    expect(
      formatFollowUpCountdown(23 * 3_600 + 59 * 60 + 31, 'id'),
    ).toBe(
      'Tindak lanjut berikutnya tersedia dalam 24 jam.',
    );
  });

  it('keeps minute values below 60 and handles short intervals', () => {
    expect(formatFollowUpCountdown(3_600, 'id')).toContain('1 jam.');
    expect(
      formatFollowUpCountdown(59 * 60 + 59, 'id'),
    ).toContain('1 jam.');
    expect(
      formatFollowUpCountdown(45, 'id'),
    ).toContain('kurang dari 1 menit');
  });

  it('uses server time to neutralize client clock drift', () => {
    const clientNow = Date.parse('2030-01-01T00:00:00.000Z');
    const serverOffset = Date.parse(
      '2026-09-15T09:40:00.000Z',
    ) - clientNow;
    const remaining = getRemainingSeconds(
      '2026-09-16T09:40:00.000Z',
      serverOffset,
      clientNow,
    );
    expect(remaining).toBe(24 * 60 * 60);
    expect(
      getRemainingSeconds(
        '2026-09-16T09:40:00.000Z',
        serverOffset,
        clientNow + 1_000,
      ),
    ).toBe(24 * 60 * 60 - 1);
  });
});
