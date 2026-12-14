import {
  describe,
  expect,
  it,
} from 'vitest';
import {
  SerializedAsyncLock,
  SlidingWindowRateLimiter,
} from '../src/request-rate-limiter.js';

describe('request hardening primitives', () => {
  it('enforces a bounded sliding window and expires attempts', () => {
    const limiter = new SlidingWindowRateLimiter(2, 1_000);
    expect(limiter.consume('client-a', 1_000)).toBe(true);
    expect(limiter.consume('client-a', 1_100)).toBe(true);
    expect(limiter.consume('client-a', 1_200)).toBe(false);
    expect(limiter.consume('client-a', 2_101)).toBe(true);
  });

  it('serializes cross-service report mutations', async () => {
    const lock = new SerializedAsyncLock();
    const order: string[] = [];
    const first = lock.run(async () => {
      order.push('first-start');
      await Promise.resolve();
      order.push('first-end');
    });
    const second = lock.run(async () => {
      order.push('second-start');
      order.push('second-end');
    });
    await Promise.all([first, second]);
    expect(order).toEqual(
      [
        'first-start',
        'first-end',
        'second-start',
        'second-end',
      ],
    );
  });
});
