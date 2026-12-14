import { createHash, randomUUID } from 'node:crypto';
import { createClient } from 'redis';
import {
  DomainError,
  type Locale,
  type ReverseGeocodeResult,
} from '@sipfas/shared-types';
import { ReportCoordinate } from './report-coordinate.js';

export interface ReverseGeocodeInput {
  readonly latitude: number;
  readonly longitude: number;
  readonly locale: Locale;
}

export interface GeocodingProvider {
  reverse(input: ReverseGeocodeInput): Promise<ReverseGeocodeResult>;
}

export interface ReverseGeocodeCache {
  get(key: string): Promise<ReverseGeocodeResult | null>;
  set(
    key: string,
    value: ReverseGeocodeResult,
    ttlSeconds: number,
  ): Promise<void>;
}

export interface GeocodingUpstreamPermit {
  tryAcquire(): Promise<boolean>;
  readonly shared: boolean;
}

export interface GeocodingRateLimiter {
  consume(
    bucket: string,
    limit: number,
    windowSeconds: number,
  ): Promise<boolean>;
}

const cacheTtlSeconds = 604_800;
const upstreamPermitTtlMs = 1_100;
const publicConfirmationLimit = 10;
const publicConfirmationWindowSeconds = 600;

/** Ensures locale. */
function ensureLocale(value: Locale): Locale {
  if (value !== 'id' && value !== 'en')
    throw new DomainError(
      'INVALID_LOCALE',
      'Bahasa reverse geocoding tidak valid.',
    );
  return value;
}

/** Resolves an address for geocode cache key. */
export function reverseGeocodeCacheKey(input: ReverseGeocodeInput): string {
  const coordinate = ReportCoordinate.create(
    input.latitude,
    input.longitude,
  );
  return `geocode:v1:${
    ensureLocale(input.locale)
  }:${
    coordinate.latitude.toFixed(5)
  }:${
    coordinate.longitude.toFixed(5)
  }`;
}

export class ReverseGeocodeService {
  /**
   * Initializes the dependencies and starting state for reverse geocode.
   */
  constructor(
    private readonly cache: ReverseGeocodeCache,
    private readonly permit: GeocodingUpstreamPermit,
    private readonly provider: GeocodingProvider,
    private readonly rateLimiter: GeocodingRateLimiter,
    private readonly ttlSeconds = cacheTtlSeconds,
  ) {}

  /** Executes reverse geocode data for the caller. */
  async execute(
    input: ReverseGeocodeInput,
    riskBucket: string,
  ): Promise<ReverseGeocodeResult> {
    const coordinate = ReportCoordinate.create(
      input.latitude,
      input.longitude,
    );
    const locale = ensureLocale(input.locale);
    let allowed: boolean;
    try {
      allowed = await this.rateLimiter.consume(
        riskBucket,
        publicConfirmationLimit,
        publicConfirmationWindowSeconds,
      );
    } catch {
      throw new DomainError(
        'GEOCODING_UNAVAILABLE',
        'Layanan alamat sedang tidak tersedia.',
      );
    }
    if (!allowed) {
      throw new DomainError(
        'GEOCODING_RATE_LIMITED',
        'Permintaan pencarian alamat terlalu sering.',
      );
    }

    const normalizedInput = {
      latitude: coordinate.latitude,
      longitude: coordinate.longitude,
      locale,
    } as const;
    const key = reverseGeocodeCacheKey(normalizedInput);
    let cached: ReverseGeocodeResult | null;
    try {
      cached = await this.cache.get(key);
    } catch {
      if (this.permit.shared)
        throw new DomainError(
          'GEOCODING_UNAVAILABLE',
          'Layanan alamat sedang tidak tersedia.',
        );
      cached = null;
    }
    if (cached) return cached;

    let acquired: boolean;
    try {
      acquired = await this.permit.tryAcquire();
    } catch {
      throw new DomainError(
        'GEOCODING_UNAVAILABLE',
        'Layanan alamat sedang tidak tersedia.',
      );
    }
    if (!acquired)
      throw new DomainError(
        'GEOCODING_RATE_LIMITED',
        'Layanan alamat sedang sibuk. Silakan coba lagi.',
      );

    const result = await this.provider.reverse(normalizedInput);
    try {
      await this.cache.set(
        key,
        result,
        this.ttlSeconds,
      );
    } catch {
      // The upstream permit remains valid for its conservative TTL. Manual
      // address input
      // remains available.
    }
    return result;
  }
}

type NominatimResponse = {
  features?: unknown;
};

/** Records reverse geocode data for the caller. */
function record(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null &&
    !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/** Reads optional text and normalizes an empty value. */
function optionalText(
  value: unknown,
  maxLength: number,
): string | null {
  if (
    value === null || value === undefined || value === ''
  ) return null;
  if (typeof value !== 'string' || value.length > maxLength)
    throw new DomainError(
      'GEOCODING_INVALID_RESPONSE',
      'Respons alamat dari provider tidak valid.',
    );
  return value.trim() || null;
}

/** Maps nominatim response. */
export function mapNominatimResponse(
  payload: unknown,
): ReverseGeocodeResult {
  const root = record(payload) as NominatimResponse | null;
  const features = root?.features;
  if (!Array.isArray(features) || features.length === 0)
    throw new DomainError(
      'GEOCODING_INVALID_RESPONSE',
      'Alamat tidak ditemukan.',
    );
  const feature = record(features[0]);
  const properties = record(feature?.properties);
  const geocoding = record(
    properties?.geocoding,
  ) ?? record(feature?.address);
  if (!geocoding)
    throw new DomainError(
      'GEOCODING_INVALID_RESPONSE',
      'Respons alamat dari provider tidak valid.',
    );
  const displayName = optionalText(
    geocoding.label ?? geocoding.display_name,
    1_000,
  );
  if (!displayName)
    throw new DomainError(
      'GEOCODING_INVALID_RESPONSE',
      'Respons alamat dari provider tidak valid.',
    );
  return {
    displayName,
    road: optionalText(geocoding.street ?? geocoding.road, 255),
    houseNumber: optionalText(
      geocoding.housenumber ?? geocoding.house_number,
      64,
    ),
    village: optionalText(
      geocoding.locality ?? geocoding.village,
      150,
    ),
    subdistrict: optionalText(
      geocoding.suburb ?? geocoding.subdistrict,
      150,
    ),
    district: optionalText(geocoding.district, 150),
    city: optionalText(
      geocoding.city ?? geocoding.town ?? geocoding.municipality,
      150,
    ),
    province: optionalText(
      geocoding.state ?? geocoding.province,
      150,
    ),
    postalCode: optionalText(
      geocoding.postcode ?? geocoding.postal_code,
      32,
    ),
    country: optionalText(geocoding.country, 150),
    provider: 'nominatim',
  };
}

/** Validates safe provider base URL input used by reverse geocode. */
function safeProviderBaseUrl(value: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error('NOMINATIM_BASE_URL tidak valid.');
  }
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    ![
      'https:',
      ...((process.env.SIPFAS_ENVIRONMENT ??
        process.env.NODE_ENV) === 'production'
        ? []
        : ['http:']),
    ].includes(url.protocol)
  ) {
    throw new Error(
      'NOMINATIM_BASE_URL harus berupa endpoint HTTPS yang aman.',
    );
  }
  return url;
}

export class NominatimGeocodingProvider implements GeocodingProvider {
  private readonly baseUrl: URL;
  private readonly userAgent: string;

  /**
   * Initializes the dependencies and starting state for nominatim geocoding
   * provider.
   */
  constructor(
    baseUrl = process.env.NOMINATIM_BASE_URL ??
      'https://nominatim.openstreetmap.org',
    userAgent = process.env.NOMINATIM_USER_AGENT ?? 'SIPFAS/1.0',
  ) {
    this.baseUrl = safeProviderBaseUrl(baseUrl);
    this.userAgent = userAgent.trim() || 'SIPFAS/1.0';
  }

  /**
   * Resolves an address for nominatim geocoding provider data for the
   * caller.
   */
  async reverse(input: ReverseGeocodeInput): Promise<ReverseGeocodeResult> {
    const url = new URL('/reverse', this.baseUrl);
    url.searchParams.set('format', 'geocodejson');
    url.searchParams.set('lat', String(input.latitude));
    url.searchParams.set('lon', String(input.longitude));
    url.searchParams.set('zoom', '18');
    url.searchParams.set('addressdetails', '1');
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5_000);
    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': this.userAgent,
          Accept: 'application/json',
          'Accept-Language': input.locale === 'id'
            ? 'id,en'
            : 'en,id',
        },
        signal: controller.signal,
      });
      if (!response.ok)
        throw new DomainError(
          'GEOCODING_UNAVAILABLE',
          'Layanan alamat sedang tidak tersedia.',
        );
      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        throw new DomainError(
          'GEOCODING_INVALID_RESPONSE',
          'Respons alamat dari provider tidak valid.',
        );
      }
      return mapNominatimResponse(payload);
    } catch (error) {
      if (error instanceof DomainError) throw error;
      if (error instanceof Error && error.name === 'AbortError')
        throw new DomainError(
          'GEOCODING_TIMEOUT',
          'Pencarian alamat melewati batas waktu.',
        );
      throw new DomainError(
        'GEOCODING_UNAVAILABLE',
        'Layanan alamat sedang tidak tersedia.',
      );
    } finally {
      clearTimeout(timeoutId);
    }
  }
}

export class InMemoryReverseGeocodeCache implements ReverseGeocodeCache {
  private readonly values = new Map<
    string,
    { value: ReverseGeocodeResult; expiresAt: number }
  >();

  /** Returns in memory reverse geocode cache data for the caller. */
  async get(key: string): Promise<ReverseGeocodeResult | null> {
    const entry = this.values.get(key);
    if (!entry || entry.expiresAt <= Date.now()) {
      this.values.delete(key);
      return null;
    }
    return entry.value;
  }

  /** Sets in memory reverse geocode cache data for the caller. */
  async set(
    key: string,
    value: ReverseGeocodeResult,
    ttlSeconds: number,
  ): Promise<void> {
    this.values.set(
      key,
      { value, expiresAt: Date.now() + ttlSeconds * 1_000 },
    );
  }
}

export class InMemoryUpstreamPermit implements GeocodingUpstreamPermit {
  readonly shared = false;
  private heldUntil = 0;

  /** Attempts to acquire a permit for an upstream request. */
  async tryAcquire(): Promise<boolean> {
    if (this.heldUntil > Date.now()) return false;
    this.heldUntil = Date.now() + upstreamPermitTtlMs;
    return true;
  }
}

export class InMemoryGeocodingRateLimiter implements GeocodingRateLimiter {
  private readonly windows = new Map<
    string,
    { count: number; expiresAt: number }
  >();

  /** Consumes in memory geocoding rate limiter data for the caller. */
  async consume(
    bucket: string,
    limit: number,
    windowSeconds: number,
  ): Promise<boolean> {
    const now = Date.now();
    const current = this.windows.get(bucket);
    if (!current || current.expiresAt <= now) {
      this.windows.set(bucket, {
        count: 1,
        expiresAt: now + windowSeconds * 1_000,
      });
      return true;
    }
    if (current.count >= limit) return false;
    current.count += 1;
    return true;
  }
}

interface RedisCommands {
  isReady: boolean;
  connect(): Promise<void>;
  get(key: string): Promise<string | null>;
  set(
    key: string,
    value: string,
    options?: { NX?: boolean; PX?: number },
  ): Promise<string | null>;
  incr(key: string): Promise<number>;
  expire(key: string, seconds: number): Promise<boolean>;
}

class RedisConnection {
  private connection: Promise<void> | null = null;

  /**
   * Initializes the dependencies and starting state for redis connection.
   */
  constructor(private readonly client: RedisCommands) {}

  /** Waits for the Redis connection before using it. */
  async ready(): Promise<RedisCommands> {
    if (!this.client.isReady) {
      this.connection ??= this.client.connect();
      await this.connection;
    }
    return this.client;
  }
}

class RedisReverseGeocodeCache implements ReverseGeocodeCache {
  /**
   * Initializes the dependencies and starting state for redis reverse
   * geocode cache.
   */
  constructor(private readonly connection: RedisConnection) {}

  /** Returns redis reverse geocode cache data for the caller. */
  async get(key: string): Promise<ReverseGeocodeResult | null> {
    const value = await (await this.connection.ready()).get(key);
    if (!value) return null;
    const parsed = JSON.parse(value) as ReverseGeocodeResult;
    if (
      parsed.provider !== 'nominatim' ||
        typeof parsed.displayName !== 'string'
    )
      throw new DomainError(
        'GEOCODING_INVALID_RESPONSE',
        'Cache alamat tidak valid.',
      );
    return parsed;
  }

  /** Sets redis reverse geocode cache data for the caller. */
  async set(
    key: string,
    value: ReverseGeocodeResult,
    ttlSeconds: number,
  ): Promise<void> {
    await (
      await this.connection.ready()
    ).set(
      key,
      JSON.stringify(value),
      { PX: ttlSeconds * 1_000 },
    );
  }
}

class RedisUpstreamPermit implements GeocodingUpstreamPermit {
  readonly shared = true;
  /**
   * Initializes the dependencies and starting state for redis upstream
   * permit.
   */
  constructor(private readonly connection: RedisConnection) {}

  /** Attempts to acquire a permit for an upstream request. */
  async tryAcquire(): Promise<boolean> {
    const result = await (
      await this.connection.ready()
    ).set(
      'nominatim:permit',
      randomUUID(),
      { NX: true, PX: upstreamPermitTtlMs },
    );
    return result === 'OK';
  }
}

class RedisGeocodingRateLimiter implements GeocodingRateLimiter {
  /**
   * Initializes the dependencies and starting state for redis geocoding
   * rate limiter.
   */
  constructor(private readonly connection: RedisConnection) {}

  /** Consumes redis geocoding rate limiter data for the caller. */
  async consume(
    bucket: string,
    limit: number,
    windowSeconds: number,
  ): Promise<boolean> {
    const key = `geocode:confirm:${bucket}`;
    const client = await this.connection.ready();
    const count = await client.incr(key);
    if (count === 1) await client.expire(key, windowSeconds);
    return count <= limit;
  }
}

/** Hashes risk bucket. */
function hashRiskBucket(value: string): string {
  return createHash('sha256')
    .update(value || 'unknown')
    .digest('hex')
    .slice(0, 32);
}

/** Builds the bucket used to limit repeated reverse geocoding requests. */
export function riskBucketFromIp(ip: string | undefined): string {
  return hashRiskBucket(ip ?? 'unknown');
}

/** Creates geocoding runtime. */
export function createGeocodingRuntime() {
  const redisUrl = process.env.REDIS_URL;
  const environment =
    process.env.SIPFAS_ENVIRONMENT ?? process.env.NODE_ENV ??
      'development';
  if (!redisUrl || environment === 'development') {
    return {
      service: new ReverseGeocodeService(
        new InMemoryReverseGeocodeCache(),
        new InMemoryUpstreamPermit(),
        new NominatimGeocodingProvider(),
        new InMemoryGeocodingRateLimiter(),
      ),
      // Local development should not depend on an optional Redis container
      // for address lookup.
      usingSharedRedis: false,
    };
  }

  const client = createClient({ url: redisUrl });
  client.on('error', () => undefined);
  const connection = new RedisConnection(
    client as unknown as RedisCommands,
  );
  return {
    service: new ReverseGeocodeService(
      new RedisReverseGeocodeCache(connection),
      new RedisUpstreamPermit(connection),
      new NominatimGeocodingProvider(),
      new RedisGeocodingRateLimiter(connection),
    ),
    usingSharedRedis: true,
  };
}
