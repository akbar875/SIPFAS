import {
  useEffect,
  useRef,
  useState,
} from 'react';
import { LocationMap } from './location-map';
import {
  useBrowserGeolocation,
} from '../hooks/use-browser-geolocation';
import {
  reverseGeocode,
} from '../services/reverse-geocode.client';
import type { LocationCoordinate } from '../types';

type LocationForm = LocationCoordinate & {
  address: string;
  locationDetail: string;
  locationConfirmed: boolean;
  geocodeStatus: 'RESOLVED' | 'MANUAL' | 'UNAVAILABLE';
};

type LocationStepProps = {
  form: LocationForm;
  updateForm: (
    key: keyof LocationForm,
    value: LocationForm[keyof LocationForm],
  ) => void;
  language: 'id' | 'en';
  onNext: () => void;
  onBack: () => void;
};

const copy = {
  id: {
    title: 'Lokasi laporan',
    instruction:
      'Pilih lokasi fasilitas yang dilaporkan pada peta. Gunakan ' +
      'lokasi perangkat jika Anda sedang berada di lokasi tersebut.',
    useMyLocation: 'Gunakan Lokasi Saya',
    locating: 'Mencari lokasi...',
    coordinate: 'Koordinat',
    coordinateHelp:
      'Ubah koordinat untuk memindahkan titik pada peta. Perubahan ' +
      'diterapkan saat Anda keluar dari kolom.',
    coordinateInvalid:
      (
        "Masukkan latitude antara -90 dan 90 serta longitude antara -180 " +
        "dan 180."
      ),
    latitude: 'Latitude',
    longitude: 'Longitude',
    fullAddress: 'Alamat Lengkap',
    addressHelper:
      'Alamat terisi otomatis dari lokasi yang dipilih dan tetap bisa ' +
      'diedit. Tambahkan patokan atau informasi lain yang membantu ' +
      'petugas menemukan lokasi.',
    detail: 'Detail Lokasi',
    detailHelper:
      'Tambahkan patokan atau posisi yang lebih spesifik, misalnya di ' +
      'depan halte atau dekat pintu masuk taman.',
    loading: 'Mencari alamat...',
    success: 'Alamat berhasil ditemukan.',
    unavailable:
      (
        "Alamat tidak dapat ditemukan secara otomatis. Silakan isi alamat " +
        "secara manual."
      ),
    denied:
      (
        "Akses lokasi tidak diberikan. Anda tetap dapat memilih lokasi " +
        "secara manual pada peta."
      ),
    unsupported:
      'Perangkat ini tidak mendukung pengambilan lokasi otomatis. ' +
      'Pilih lokasi secara manual pada peta.',
    timeout:
      'Pengambilan lokasi melewati batas waktu. Coba lagi atau pilih ' +
      'lokasi secara manual pada peta.',
    accuracy:
      'Akurasi lokasi masih rendah. Geser marker agar sesuai dengan ' +
      'lokasi fasilitas yang dilaporkan.',
    locationRequired:
      'Pilih titik lokasi pada peta atau gunakan lokasi perangkat.',
    addressRequired: 'Alamat lengkap minimal 10 karakter.',
    detailRequired: 'Detail lokasi minimal 5 karakter.',
    back: 'Kembali',
    next: 'Lanjut',
  },
  en: {
    title: 'Report location',
    instruction:
      'Choose the facility location on the map. Use your device ' +
      'location if you are at the reported location.',
    useMyLocation: 'Use My Location',
    locating: 'Finding location...',
    coordinate: 'Coordinates',
    coordinateHelp:
      (
        "Edit the coordinates to move the map point. Changes apply when " +
        "you leave the field."
      ),
    coordinateInvalid:
      (
        "Enter a latitude between -90 and 90 and a longitude between -180 " +
        "and 180."
      ),
    latitude: 'Latitude',
    longitude: 'Longitude',
    fullAddress: 'Full Address',
    addressHelper:
      'The address is filled from the selected location and remains ' +
      'editable. Add a landmark or other details that help officers ' +
      'find it.',
    detail: 'Location Detail',
    detailHelper:
      'Add a landmark or more specific position, such as in front of a ' +
      'bus stop or near a park entrance.',
    loading: 'Finding address...',
    success: 'Address found.',
    unavailable:
      'The address could not be found automatically. Please enter it manually.',
    denied:
      (
        "Location access was not granted. You can still select the " +
        "location manually on the map."
      ),
    unsupported:
      'This device does not support automatic location. Choose the ' +
      'location manually on the map.',
    timeout:
      (
        "Location request timed out. Try again or choose the location " +
        "manually on the map."
      ),
    accuracy:
      (
        "Location accuracy is low. Move the marker to match the reported " +
        "facility."
      ),
    locationRequired:
      'Choose a point on the map or use your device location.',
    addressRequired: 'Full address must be at least 10 characters.',
    detailRequired: 'Location detail must be at least 5 characters.',
    back: 'Back',
    next: 'Continue',
  },
} as const;

/** Checks that the selected location contains usable map coordinates. */
function validCoordinate(coordinate: LocationCoordinate): boolean {
  return (
    Number.isFinite(coordinate.latitude) &&
    Number.isFinite(coordinate.longitude) &&
    coordinate.latitude >= -90 &&
    coordinate.latitude <= 90 &&
    coordinate.longitude >= -180 &&
    coordinate.longitude <= 180
  );
}

/** Renders location step for the application. */
export function LocationStep({
  form,
  updateForm,
  language,
  onNext,
  onBack,
}: Readonly<LocationStepProps>) {
  const labels = copy[language];
  const geolocation = useBrowserGeolocation();
  const initialCoordinate = form.locationConfirmed
    ? { latitude: form.latitude, longitude: form.longitude }
    : null;
  const [selected, setSelected] = useState<LocationCoordinate | null>(
    initialCoordinate,
  );
  const [coordinateDraft, setCoordinateDraft] = useState({
    latitude: initialCoordinate ? String(
      initialCoordinate.latitude,
    ) : '',
    longitude: initialCoordinate ? String(
      initialCoordinate.longitude,
    ) : '',
  });
  const [geocodingState, setGeocodingState] = useState<
    'IDLE' | 'LOADING' | 'SUCCESS' | 'UNAVAILABLE'
  >('IDLE');
  const [error, setError] = useState<string | null>(null);
  const versionRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  /** Applies coordinate. */
  const applyCoordinate = async (coordinate: LocationCoordinate) => {
    if (!validCoordinate(coordinate)) {
      setError(labels.locationRequired);
      return;
    }
    const requestVersion = ++versionRef.current;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    updateForm('latitude', coordinate.latitude);
    updateForm('longitude', coordinate.longitude);
    updateForm('locationConfirmed', true);
    updateForm('geocodeStatus', 'MANUAL');
    updateForm('address', '');
    setCoordinateDraft({
      latitude: String(coordinate.latitude),
      longitude: String(coordinate.longitude),
    });
    setSelected(coordinate);
    setError(null);
    setGeocodingState('LOADING');
    try {
      const result = await reverseGeocode(
        coordinate,
        language,
        controller.signal,
      );
      if (requestVersion !== versionRef.current) return;
      updateForm('address', result.displayName);
      updateForm('geocodeStatus', 'RESOLVED');
      setGeocodingState('SUCCESS');
    } catch (requestError) {
      if (controller.signal.aborted) return;
      if (requestVersion !== versionRef.current) return;
      setGeocodingState('UNAVAILABLE');
      updateForm('geocodeStatus', 'UNAVAILABLE');
      setError(
        requestError instanceof Error
          ? requestError.message
          : labels.unavailable,
      );
    }
  };

  useEffect(() => {
    if (geolocation.state === 'success' && geolocation.location) {
      void applyCoordinate({
        latitude: geolocation.location.latitude,
        longitude: geolocation.location.longitude,
      });
    }
  }, [geolocation.location, geolocation.state]);

  /** Applies coordinate draft. */
  const applyCoordinateDraft = () => {
    if (
      !coordinateDraft.latitude.trim() ||
        !coordinateDraft.longitude.trim()
    ) {
      setError(labels.coordinateInvalid);
      return;
    }
    const coordinate = {
      latitude: Number(coordinateDraft.latitude),
      longitude: Number(coordinateDraft.longitude),
    };
    if (!validCoordinate(coordinate)) {
      setError(labels.coordinateInvalid);
      return;
    }
    if (
      selected?.latitude === coordinate.latitude &&
      selected.longitude === coordinate.longitude
    ) {
      updateForm('locationConfirmed', true);
      setError(null);
      return;
    }
    void applyCoordinate(coordinate);
  };

  /** Validates the selected location before advancing the report form. */
  const continueFromLocation = () => {
    if (!selected) return setError(labels.locationRequired);
    if (form.address.trim().length < 10) return setError(
      labels.addressRequired,
    );
    if (form.locationDetail.trim().length < 5)
      return setError(labels.detailRequired);
    onNext();
  };

  const geolocationMessage =
    geolocation.state === 'denied'
      ? labels.denied
      : geolocation.state === 'unavailable'
        ? labels.unsupported
        : geolocation.state === 'timeout'
          ? labels.timeout
          : null;
  const coordinateDraftMatchesSelection = Boolean(
    selected &&
    coordinateDraft.latitude.trim() &&
    coordinateDraft.longitude.trim() &&
    Number(coordinateDraft.latitude) === selected.latitude &&
    Number(coordinateDraft.longitude) === selected.longitude,
  );

  return (
    <fieldset>
      <legend>{labels.title}</legend>
      <p className="form-help">{labels.instruction}</p>
      <LocationMap
        value={selected}
        onChange={(coordinate) => void applyCoordinate(coordinate)}
      />
      <div className="location-toolbar">
        <button
          className="button button-outline button-small"
          type="button"
          onClick={geolocation.requestLocation}
          disabled={geolocation.state === 'requesting'}
        >
          {geolocation.state === 'requesting'
            ? labels.locating
            : labels.useMyLocation}
        </button>
      </div>
      {geolocationMessage && (
        <p
          className="location-status"
          role="status"
        >
          {geolocationMessage}
        </p>
      )}
      {geolocation.location &&
        geolocation.location.accuracyMeters > 100 && (
        <p
          className="location-status location-status-warning"
          role="status"
        >
          {labels.accuracy}
        </p>
      )}
      {geocodingState === 'LOADING' && (
        <p
          className="location-status"
          role="status"
        >
          {labels.loading}
        </p>
      )}
      {geocodingState === 'SUCCESS' && (
        <p
          className="location-status location-status-success"
          role="status"
        >
          {labels.success}
        </p>
      )}
      {geocodingState === 'UNAVAILABLE' && (
        <p
          className="location-status"
          role="status"
        >
          {labels.unavailable}
        </p>
      )}
      {error && (
        <p
          className="flow-error"
          role="alert"
        >
          {error}
        </p>
      )}
      <section
        className="coordinate-panel"
        aria-label={labels.coordinate}
      >
        <h3>{labels.coordinate}</h3>
        <p className="form-help">{labels.coordinateHelp}</p>
        <div className="form-grid coordinate-grid">
          <label className="form-field">
            <span>{labels.latitude}</span>
            <input
              inputMode="decimal"
              value={coordinateDraft.latitude}
              onChange={(event) => {
                setCoordinateDraft((current) => ({
                  ...current,
                  latitude: event.target.value,
                }));
                updateForm('locationConfirmed', false);
                setError(null);
              }}
              onBlur={applyCoordinateDraft}
              aria-invalid={error === labels.coordinateInvalid}
              required
            />
          </label>
          <label className="form-field">
            <span>{labels.longitude}</span>
            <input
              inputMode="decimal"
              value={coordinateDraft.longitude}
              onChange={(event) => {
                setCoordinateDraft((current) => ({
                  ...current,
                  longitude: event.target.value,
                }));
                updateForm('locationConfirmed', false);
                setError(null);
              }}
              onBlur={applyCoordinateDraft}
              aria-invalid={error === labels.coordinateInvalid}
              required
            />
          </label>
        </div>
      </section>
      <label className="form-field">
        <span>{labels.fullAddress}</span>
        <input
          value={form.address}
          onChange={(event) => {
            versionRef.current += 1;
            abortRef.current?.abort();
            setGeocodingState('IDLE');
            setError(null);
            updateForm('address', event.target.value);
            updateForm('geocodeStatus', 'MANUAL');
          }}
          minLength={10}
          maxLength={500}
          aria-describedby="location-address-help"
          required
        />
      </label>
      <p
        id="location-address-help"
        className="form-help"
      >
        {labels.addressHelper}
      </p>
      <label className="form-field">
        <span>{labels.detail}</span>
        <textarea
          value={form.locationDetail}
          onChange={(event) => updateForm(
            'locationDetail',
            event.target.value,
          )}
          minLength={5}
          maxLength={500}
          rows={3}
          aria-describedby="location-detail-help"
          required
        />
      </label>
      <p
        id="location-detail-help"
        className="form-help"
      >
        {labels.detailHelper}
      </p>
      <div className="flow-actions">
        <button
          className="button button-outline"
          type="button"
          onClick={onBack}
        >
          {labels.back}
        </button>
        <button
          className="button button-primary"
          type="button"
          onClick={continueFromLocation}
          disabled={
            !selected ||
            !coordinateDraftMatchesSelection ||
            geocodingState === 'LOADING'
          }
        >
          {labels.next}
        </button>
      </div>
    </fieldset>
  );
}
