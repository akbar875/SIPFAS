// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  useBrowserGeolocation,
} from './use-browser-geolocation';

afterEach(() => vi.unstubAllGlobals());
describe('browser geolocation', () => {
  it((
    "requests location only after an explicit user action, using a " +
    "one-shot lookup"
  ), () => {
    const getCurrentPosition = vi.fn((success: PositionCallback) =>
      success({
        coords: {
          latitude: -6.4,
          longitude: 106.8,
          accuracy: 20,
        },
      } as GeolocationPosition),
    );
    vi.stubGlobal(
      'navigator',
      { geolocation: { getCurrentPosition } },
    );
    const { result } = renderHook(useBrowserGeolocation);
    expect(getCurrentPosition).not.toHaveBeenCalled();
    act(() => result.current.requestLocation());
    expect(result.current.state).toBe('success');
    expect(result.current.location).toEqual({
      latitude: -6.4,
      longitude: 106.8,
      accuracyMeters: 20,
    });
    expect(getCurrentPosition).toHaveBeenCalledWith(
      expect.any(Function),
      expect.any(Function),
      expect.objectContaining({
        timeout: 10000,
        maximumAge: 30000,
      }),
    );
  });
  it.each([
    [1, 'denied'],
    [3, 'timeout'],
    [2, 'error'],
  ])('handles device error %s as %s', (code, state) => {
    vi.stubGlobal('navigator', {
      geolocation: {
        /** Supplies test data for current position. */
        getCurrentPosition: (
          _success: PositionCallback,
          error: PositionErrorCallback,
        ) =>
          error(
            {
              code,
              PERMISSION_DENIED: 1,
              TIMEOUT: 3,
            } as GeolocationPositionError,
          ),
      },
    });
    const { result } = renderHook(useBrowserGeolocation);
    act(() => result.current.requestLocation());
    expect(result.current.state).toBe(state);
  });
  it('supports devices without geolocation', () => {
    vi.stubGlobal('navigator', {});
    const { result } = renderHook(useBrowserGeolocation);
    act(() => result.current.requestLocation());
    expect(result.current.state).toBe('unavailable');
  });
});
