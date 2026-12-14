import {
  describe,
  expect,
  it,
} from 'vitest';
import {
  InMemoryGeocodingRateLimiter,
  InMemoryReverseGeocodeCache,
  ReverseGeocodeService,
  reverseGeocodeCacheKey,
  type GeocodingProvider,
  type GeocodingUpstreamPermit,
  mapNominatimResponse,
} from '../src/index.js';
import type {
  ReverseGeocodeResult,
} from '@sipfas/shared-types';

const result: ReverseGeocodeResult = {
  displayName: 'Jl. Margonda Raya, Depok',
  road: 'Jl. Margonda Raya',
  houseNumber: null,
  village: null,
  subdistrict: null,
  district: 'Beji',
  city: 'Depok',
  province: 'Jawa Barat',
  postalCode: '16424',
  country: 'Indonesia',
  provider: 'nominatim',
};

class FakeProvider implements GeocodingProvider {
  calls = 0;
  /** Resolves an address for fake provider data for the caller. */
  async reverse(): Promise<ReverseGeocodeResult> {
    this.calls += 1;
    return result;
  }
}

class FakePermit implements GeocodingUpstreamPermit {
  shared = false;
  acquired = 0;
  /** Attempts to acquire a permit for an upstream request. */
  async tryAcquire(): Promise<boolean> {
    this.acquired += 1;
    return true;
  }
}

describe('ReverseGeocodeService', () => {
  it(
    'normalizes the cache key and avoids the provider on a cache hit',
    async () => {
      const provider = new FakeProvider();
      const service = new ReverseGeocodeService(
        new InMemoryReverseGeocodeCache(),
        new FakePermit(),
        provider,
        new InMemoryGeocodingRateLimiter(),
      );
      await service.execute(
        {
          latitude: -6.400001,
          longitude: 106.820009,
          locale: 'id',
        },
        'risk-test',
      );
      await service.execute(
        {
          latitude: -6.400004,
          longitude: 106.820006,
          locale: 'id',
        },
        'risk-test',
      );
      expect(
        reverseGeocodeCacheKey(
          {
            latitude: -6.400001,
            longitude: 106.820009,
            locale: 'id',
          },
        ),
      ).toBe('geocode:v1:id:-6.40000:106.82001');
      expect(provider.calls).toBe(1);
    },
  );

  it('rejects coordinates outside the valid geographic range', async () => {
    const service = new ReverseGeocodeService(
      new InMemoryReverseGeocodeCache(),
      new FakePermit(),
      new FakeProvider(),
      new InMemoryGeocodingRateLimiter(),
    );
    await expect(
      service.execute(
        {
          latitude: 91,
          longitude: 106,
          locale: 'id',
        },
        'risk-test',
      ),
    ).rejects.toMatchObject({ code: 'INVALID_COORDINATE' });
  });

  it('enforces ten confirmations per risk bucket', async () => {
    const service = new ReverseGeocodeService(
      new InMemoryReverseGeocodeCache(),
      new FakePermit(),
      new FakeProvider(),
      new InMemoryGeocodingRateLimiter(),
    );
    for (let count = 0; count < 10; count += 1)
      await service.execute(
        {
          latitude: -6.4,
          longitude: 106.82 + count / 10_000,
          locale: 'en',
        },
        'risk-limit',
      );
    await expect(
      service.execute(
        {
          latitude: -6.4,
          longitude: 106.83,
          locale: 'en',
        },
        'risk-limit',
      ),
    ).rejects.toMatchObject({
      code: 'GEOCODING_RATE_LIMITED',
    });
  });
});

describe('mapNominatimResponse', () => {
  it('accepts only the normalized geocodejson shape', () => {
    const mapped = mapNominatimResponse({
      features: [{
        properties: {
          geocoding: { label: 'Depok', city: 'Depok' },
        },
      }],
    });
    expect(mapped).toMatchObject({
      displayName: 'Depok',
      city: 'Depok',
      provider: 'nominatim',
    });
    expect(
      () => mapNominatimResponse({ features: [] }),
    ).toThrowError();
  });
});
