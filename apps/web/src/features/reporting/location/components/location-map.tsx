import {
  useEffect,
  useRef,
  useState,
} from 'react';
import type {
  Map as MapLibreMap,
  Marker as MapLibreMarker,
  MapMouseEvent,
} from 'maplibre-gl';
import type { LocationCoordinate } from '../types';

const defaultCenter: [number, number] = [
  Number(import.meta.env.VITE_DEFAULT_MAP_LONGITUDE ?? 106.7942),
  Number(import.meta.env.VITE_DEFAULT_MAP_LATITUDE ?? -6.4025),
];
const defaultZoom = Number(
  import.meta.env.VITE_DEFAULT_MAP_ZOOM ?? 13,
);

const tileUrl =
  import.meta.env.VITE_OSM_TILE_URL ??
    'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

const osmRasterStyle = {
  version: 8 as const,
  sources: {
    osm: {
      type: 'raster' as const,
      tiles: [tileUrl],
      tileSize: 256,
      attribution: '© OpenStreetMap contributors',
    },
  },
  layers: [{
    id: 'osm',
    type: 'raster' as const,
    source: 'osm',
  }],
};

type LocationMapProps = {
  value: LocationCoordinate | null;
  onChange: (coordinate: LocationCoordinate) => void;
  onStateChange?: (state: 'loading' | 'ready' | 'error') => void;
};

/** Renders location map for the application. */
export function LocationMap(
  {
    value,
    onChange,
    onStateChange,
  }: Readonly<LocationMapProps>,
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<MapLibreMarker | null>(null);
  const valueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  const onStateChangeRef = useRef(onStateChange);
  const [mapError, setMapError] = useState(false);

  valueRef.current = value;
  onChangeRef.current = onChange;
  onStateChangeRef.current = onStateChange;

  useEffect(() => {
    let disposed = false;
    let map: MapLibreMap | null = null;
    let marker: MapLibreMarker | null = null;

    /** Initializes location map data for the caller. */
    const initialize = async () => {
      onStateChangeRef.current?.('loading');
      try {
        const {
          AttributionControl,
          Map,
          Marker,
          NavigationControl,
          setWorkerUrl,
        } =
          await import('maplibre-gl');
        if (disposed || !containerRef.current) return;

        setWorkerUrl('/maplibre/maplibre-gl-worker.mjs');
        map = new Map({
          container: containerRef.current,
          style: osmRasterStyle,
          center: valueRef.current
            ? [valueRef.current.longitude, valueRef.current.latitude]
            : defaultCenter,
          zoom: valueRef.current ? 17 : defaultZoom,
          dragRotate: false,
          pitchWithRotate: false,
          attributionControl: false,
        });
        marker = new Marker({ draggable: true });
        map.addControl(
          new NavigationControl({ showCompass: false }),
          'top-right',
        );
        map.addControl(
          new AttributionControl({ compact: false }),
          'bottom-right',
        );

        const current = valueRef.current;
        if (current) marker.setLngLat(
          [current.longitude, current.latitude],
        ).addTo(map);

        /** Handles map click interactions in location map. */
        const handleMapClick = (event: MapMouseEvent) => {
          event.originalEvent.stopPropagation();
          const coordinate = {
            latitude: event.lngLat.lat,
            longitude: event.lngLat.lng,
          };
          marker?.setLngLat(
            [coordinate.longitude, coordinate.latitude],
          ).addTo(map!);
          onChangeRef.current(coordinate);
        };
        /** Handles drag end interactions in location map. */
        const handleDragEnd = () => {
          if (!marker) return;
          const point = marker.getLngLat();
          onChangeRef.current(
            { latitude: point.lat, longitude: point.lng },
          );
        };
        /** Handles map error interactions in location map. */
        const handleMapError = () => {
          if (disposed) return;
          setMapError(true);
          onStateChangeRef.current?.('error');
        };

        map.on('click', handleMapClick);
        marker.on('dragend', handleDragEnd);
        map.on('error', handleMapError);
        mapRef.current = map;
        markerRef.current = marker;
        onStateChangeRef.current?.('ready');
      } catch {
        if (!disposed) {
          setMapError(true);
          onStateChangeRef.current?.('error');
        }
      }
    };

    void initialize();
    return () => {
      disposed = true;
      marker?.remove();
      map?.remove();
      markerRef.current = null;
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker) return;
    if (!value) {
      marker.remove();
      return;
    }
    marker.setLngLat([value.longitude, value.latitude]).addTo(map);
    map.easeTo({
      center: [value.longitude, value.latitude],
      duration: window.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches ? 0 : 250,
    });
  }, [value]);

  return (
    <div className="location-map-shell">
      <div
        ref={containerRef}
        className="location-map"
        role="application"
        aria-label="Peta pemilihan lokasi laporan"
      />
      {mapError && (
        <p
          className="location-map-error"
          role="alert"
        >
          Peta tidak dapat dimuat. Anda tetap dapat memasukkan koordinat dan
          alamat secara
          manual.
        </p>
      )}
    </div>
  );
}
