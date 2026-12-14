import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';

// Runs only against the isolated API created by verify-admin-http; never a
// supplied public URL.
export async function verifyReadLoad(base, cookie, origin) {
  const paths = [
    '/api/v1/internal/reports?page=1&pageSize=20',
    '/api/v1/internal/recap',
    '/api/v1/internal/performance',
    '/api/v1/public/catalog',
  ];
  const requests = 600,
    concurrency = 12,
    durations = [];
  let next = 0,
    failures = 0;
  const started = performance.now();
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      for (;;) {
        const index = next++;
        if (index >= requests) break;
        const before = performance.now();
        try {
          const response = await fetch(
            `${base}${paths[index % paths.length]}`,
            {
              headers: { Cookie: cookie, Origin: origin },
              signal: AbortSignal.timeout(5000),
            },
          );
          const body = await response.json();
          if (!response.ok || !body || typeof body !== 'object')
            failures++;
        } catch {
          failures++;
        }
        durations.push(performance.now() - before);
      }
    }),
  );
  const elapsedMs = performance.now() - started;
  durations.sort((a, b) => a - b);
  /** Calculates the latency percentile reported by the load check. */
  const percentile = (p) =>
    Math.round(durations[Math.ceil(durations.length * p) - 1]);
  const result = {
    requests,
    concurrency,
    failures,
    p50Ms: percentile(0.5),
    p95Ms: percentile(0.95),
    p99Ms: percentile(0.99),
    requestsPerSecond: Math.round((requests / elapsedMs) * 1000),
  };
  assert.equal(failures, 0, JSON.stringify(result));
  assert(
    result.p95Ms < 1500,
    `Pilot read benchmark p95 exceeds 1500ms: ${JSON.stringify(result)}`,
  );
  return result;
}
