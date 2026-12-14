import type { LocationCoordinate } from '../types';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';

export type ReverseGeocodeResult = {
  displayName: string;
  road: string | null;
  houseNumber: string | null;
  village: string | null;
  subdistrict: string | null;
  district: string | null;
  city: string | null;
  province: string | null;
  postalCode: string | null;
  country: string | null;
  provider: 'nominatim';
};

type ReverseGeocodeResponse = {
  data: ReverseGeocodeResult;
  meta: { requestId: string }
};
const reverseGeocodeTimeoutMs = 10_000;

/** Resolves an address for geocode. */
export async function reverseGeocode(
  coordinate: LocationCoordinate,
  locale: 'id' | 'en',
  signal?: AbortSignal,
): Promise<ReverseGeocodeResult> {
  const controller = new AbortController();
  let timedOut = false;
  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, reverseGeocodeTimeoutMs);
  /** Forwards abort. */
  const relayAbort = () => controller.abort(signal?.reason);
  if (signal?.aborted) relayAbort();
  else signal?.addEventListener(
    'abort',
    relayAbort,
    { once: true },
  );

  try {
    const response = await fetch(`${apiBaseUrl}/public/geocoding/reverse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...coordinate, locale }),
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as {
        error?: { code?: string; message?: string };
      } | null;
      const error = new Error(
        payload?.error?.message ??
          'Alamat tidak dapat ditemukan secara otomatis.',
      );
      Object.assign(
        error,
        {
          code: payload?.error?.code ?? 'GEOCODING_UNAVAILABLE',
        },
      );
      throw error;
    }
    const payload = (await response.json()) as ReverseGeocodeResponse;
    if (
      !payload.data ||
      payload.data.provider !== 'nominatim' ||
      typeof payload.data.displayName !== 'string'
    ) {
      throw new Error('Respons alamat tidak valid.');
    }
    return payload.data;
  } catch (requestError) {
    if (timedOut)
      throw new Error(
        (
          "Pencarian alamat melewati batas waktu. Silakan isi alamat " +
          "secara manual."
        ),
        { cause: requestError },
      );
    if (signal?.aborted) throw requestError;
    if (
      requestError instanceof Error && 'code' in requestError
    ) throw requestError;
    throw new Error(
      (
        "Alamat tidak dapat ditemukan secara otomatis. Silakan isi alamat " +
        "secara manual."
      ),
      { cause: requestError },
    );
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener('abort', relayAbort);
  }
}
