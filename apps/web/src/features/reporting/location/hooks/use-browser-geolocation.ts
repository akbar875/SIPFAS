import { useCallback, useState } from 'react';

export type BrowserLocationState =
  | 'idle'
  | 'requesting'
  | 'success'
  | 'denied'
  | 'unavailable'
  | 'timeout'
  | 'error';

export type BrowserLocation = {
  latitude: number;
  longitude: number;
  accuracyMeters: number;
};

/** Manages browser geolocation. */
export function useBrowserGeolocation(): {
  state: BrowserLocationState;
  location: BrowserLocation | null;
  requestLocation: () => void;
} {
  const [state, setState] = useState<BrowserLocationState>('idle');
  const [
    location,
    setLocation,
  ] = useState<BrowserLocation | null>(null);

  const requestLocation = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setState('unavailable');
      return;
    }

    setState('requesting');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracyMeters: position.coords.accuracy,
        });
        setState('success');
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          setState('denied');
        } else if (error.code === error.TIMEOUT) {
          setState('timeout');
        } else {
          setState('error');
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10_000,
        maximumAge: 30_000,
      },
    );
  }, []);

  return {
    state,
    location,
    requestLocation,
  };
}
