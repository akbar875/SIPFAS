import type { Request } from 'express';

/**
 * Pembatas percobaan sederhana untuk runtime in-memory saat ini.
 *
 * Bucket dibatasi jumlahnya agar alamat sumber yang
 * dipalsukan/berganti-ganti
 * tidak dapat membuat map tumbuh tanpa batas. Pada deployment
 * multi-instance,
 * limiter ini tetap perlu dipindahkan ke Redis/API gateway terpusat.
 */
export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, number[]>();

  /**
   * Initializes the dependencies and starting state for sliding window rate
   * limiter.
   */
  constructor(
    private readonly maxAttempts: number,
    private readonly windowMs: number,
    private readonly maxBuckets = 10_000,
  ) {}

  /** Consumes sliding window rate limiter data for the caller. */
  consume(bucket: string, now = Date.now()): boolean {
    const windowStart = now - this.windowMs;
    const active = (this.buckets.get(bucket) ?? []).filter(
      (attemptAt) => attemptAt > windowStart,
    );
    if (active.length >= this.maxAttempts) {
      this.buckets.set(bucket, active);
      return false;
    }

    active.push(now);
    this.buckets.set(bucket, active);
    this.evictOldestBucketIfNeeded();
    return true;
  }

  /**
   * Keeps the rate limiter’s bucket store within its configured capacity.
   */
  private evictOldestBucketIfNeeded(): void {
    if (this.buckets.size <= this.maxBuckets) return;
    let oldestKey: string | undefined;
    let oldestAttempt = Number.POSITIVE_INFINITY;
    for (const [key, attempts] of this.buckets) {
      const lastAttempt = attempts.at(-1) ?? 0;
      if (lastAttempt < oldestAttempt) {
        oldestAttempt = lastAttempt;
        oldestKey = key;
      }
    }
    if (oldestKey) this.buckets.delete(oldestKey);
  }
}

/** Requests client key. */
export function requestClientKey(request: Request): string {
  return request.ip?.trim() || request.socket.remoteAddress?.trim() ||
    'unknown';
}

export class SerializedAsyncLock {
  private tail = Promise.resolve();

  /** Runs serialized async lock data for the caller. */
  async run<T>(work: () => Promise<T>): Promise<T> {
    const previous = this.tail;
    let release!: () => void;
    this.tail = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;
    try {
      return await work();
    } finally {
      release();
    }
  }
}
