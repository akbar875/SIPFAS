import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import type {
  GeoJSONSource,
  Map as MapLibreMap,
  MapLayerMouseEvent,
  Popup,
} from 'maplibre-gl';
import type { InternalRole } from '@sipfas/shared-types';
import {
  getInternalMapReports,
  type InternalMapFilters,
} from '../../lib/api-client';

const emptyCollection = {
  type: 'FeatureCollection' as const,
  features: [],
};

/** Escapes HTML. */
function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
      })[
        character
      ] ?? character,
  );
}

/** Converts the selected map bounds into a viewport query. */
function mapViewport(map: MapLibreMap) {
  const bounds = map.getBounds();
  return {
    west: bounds.getWest(),
    south: bounds.getSouth(),
    east: bounds.getEast(),
    north: bounds.getNorth(),
    zoom: map.getZoom(),
  };
}

/** Builds the HTML shown in the map marker popup. */
function popupHtml(properties: {
  reportId: string;
  reportNumber: string;
  categoryId: string;
  status: string;
  priority: string | null;
  isOverdue: boolean;
}): string {
  const priority = properties.priority
    ? escapeHtml(properties.priority)
    : 'Belum ditetapkan';
  const overdue = properties.isOverdue
    ? '<p class="admin-map-popup-overdue">Melewati SLA</p>'
    : '';
  return (
    '<div class="admin-map-popup"><strong>' +
    `${escapeHtml(properties.reportNumber)}` +
    '</strong><dl><dt>Kategori</dt><dd>' +
    `${escapeHtml(properties.categoryId)}` +
    '</dd><dt>Status</dt><dd>' +
    `${escapeHtml(properties.status)}` +
    '</dd><dt>Prioritas</dt><dd>' +
    `${priority}` +
    '</dd></dl>' +
    `${overdue}` +
    '<a href="/admin/reports/' +
    `${encodeURIComponent(properties.reportId)}` +
    '">Buka detail laporan</a></div>'
  );
}

/** Renders internal report map for the application. */
export default function InternalReportMap({
  role,
  filters,
}: {
  role: InternalRole;
  filters: InternalMapFilters;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const popupRef = useRef<Popup | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<number | null>(null);
  const loadFeaturesRef = useRef<() => void>(() => undefined);
  const scheduleLoadRef = useRef<() => void>(() => undefined);
  const [
    status,
    setStatus,
  ] = useState<'loading' | 'ready' | 'error'>('loading');
  const [message, setMessage] = useState('Memuat titik laporan...');
  const [count, setCount] = useState(0);
  const [truncated, setTruncated] = useState(false);

  const loadFeatures = useCallback(() => {
    const map = mapRef.current;
    // Adding a GeoJSON source temporarily makes isStyleLoaded() false.
    // Requiring
    // it here skipped the initial fetch after the load handler added our
    // source.
    if (!map) return;
    const source = map.getSource(
      'internal-reports',
    ) as GeoJSONSource | undefined;
    if (!source) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setStatus('loading');
    setMessage('Memuat titik laporan...');
    getInternalMapReports(
      role,
      mapViewport(map),
      filters,
      controller.signal,
    )
      .then((collection) => {
        if (controller.signal.aborted) return;
        source.setData(collection);
        setCount(collection.features.length);
        setTruncated(collection.truncated);
        setStatus('ready');
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setStatus('error');
        setMessage(
          error instanceof Error
            ? error.message
            : 'Data peta tidak dapat dimuat.',
        );
        source.setData(emptyCollection);
        setCount(0);
      });
  }, [filters, role]);

  const scheduleLoad = useCallback(() => {
    if (debounceRef.current !== null) window.clearTimeout(
      debounceRef.current,
    );
    debounceRef.current = window.setTimeout(loadFeatures, 300);
  }, [loadFeatures]);
  loadFeaturesRef.current = loadFeatures;
  scheduleLoadRef.current = scheduleLoad;

  useEffect(() => {
    let disposed = false;
    let map: MapLibreMap | null = null;
    let resizeObserver: ResizeObserver | null = null;
    void import('maplibre-gl')
      .then((runtime) => {
        if (disposed || !containerRef.current) return;
        runtime.setWorkerUrl(
          `${import.meta.env.BASE_URL}maplibre/maplibre-gl-worker.mjs`,
        );
        map = new runtime.Map({
          container: containerRef.current,
          style: {
            version: 8,
            sources: {
              osm: {
                type: 'raster',
                tiles: [
                  import.meta.env.VITE_OSM_TILE_URL ??
                    'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                ],
                tileSize: 256,
                attribution: '&copy; OpenStreetMap contributors',
              },
            },
            layers: [{
              id: 'osm',
              type: 'raster',
              source: 'osm',
            }],
          },
          center: [
            Number(
              import.meta.env.VITE_DEFAULT_MAP_LONGITUDE ?? 106.7942,
            ),
            Number(
              import.meta.env.VITE_DEFAULT_MAP_LATITUDE ?? -6.4025,
            ),
          ],
          zoom: Number(import.meta.env.VITE_DEFAULT_MAP_ZOOM ?? 11),
          attributionControl: false,
        });
        mapRef.current = map;
        // Layout workspace dapat berubah setelah session/sidebar selesai
        // dirender. Muat ulang
        // viewport saat ukuran container stabil agar request awal tidak
        // memakai bounds 0px.
        resizeObserver = new ResizeObserver(() => {
          if (!map || disposed) return;
          map.resize();
          scheduleLoadRef.current();
        });
        resizeObserver.observe(containerRef.current);
        map.addControl(
          new runtime.NavigationControl({ showCompass: true }),
          'top-right',
        );
        map.addControl(
          new runtime.AttributionControl({ compact: false }),
          'bottom-right',
        );
        map.once('load', () => {
          if (!map || disposed) return;
          map.addSource('internal-reports', {
            type: 'geojson',
            data: emptyCollection,
            cluster: true,
            clusterMaxZoom: 14,
            clusterRadius: 48,
          });
          map.addLayer({
            id: 'report-clusters',
            type: 'circle',
            source: 'internal-reports',
            filter: ['has', 'point_count'],
            paint: {
              'circle-color': '#123f70',
              'circle-radius': [
                'step',
                ['get', 'point_count'],
                18,
                25,
                23,
                100,
                29,
              ],
              'circle-stroke-color': '#ffffff',
              'circle-stroke-width': 2,
            },
          });
          map.addLayer({
            id: 'report-cluster-count',
            type: 'symbol',
            source: 'internal-reports',
            filter: ['has', 'point_count'],
            layout: {
              'text-field': '{point_count_abbreviated}',
              'text-font': ['Arial', 'sans-serif'],
              'text-size': 12,
            },
            paint: { 'text-color': '#ffffff' },
          });
          map.addLayer({
            id: 'report-points',
            type: 'circle',
            source: 'internal-reports',
            filter: ['!', ['has', 'point_count']],
            paint: {
              'circle-color': [
                'match',
                ['get', 'priority'],
                'DARURAT',
                '#b44848',
                'TINGGI',
                '#b9701d',
                '#123f70',
              ],
              'circle-radius': 8,
              'circle-stroke-color': '#ffffff',
              'circle-stroke-width': 2,
            },
          });
          map.on('click', 'report-clusters', (event) => {
            const feature = event.features?.[0];
            if (!feature) return;
            const source = map?.getSource('internal-reports') as
              | GeoJSONSource
              | undefined;
            const clusterId = feature.properties?.cluster_id;
            if (source && typeof clusterId === 'number') {
              void source.getClusterExpansionZoom(clusterId).then((zoom) =>
                map?.easeTo({
                  center:
                    feature.geometry.type === 'Point'
                      ? (feature.geometry.coordinates as [
                        number,
                        number,
                      ])
                      : map.getCenter(),
                  zoom,
                }),
              );
            }
          });
          map.on('click', 'report-points', (event: MapLayerMouseEvent) => {
            const feature = event.features?.[0];
            if (!feature || feature.geometry.type !== 'Point')
              return;
            const properties = feature.properties as {
              reportId: string;
              reportNumber: string;
              categoryId: string;
              status: string;
              priority: string | null;
              isOverdue: boolean;
            };
            popupRef.current?.remove();
            popupRef.current = new runtime.Popup({
              closeButton: true,
              closeOnClick: true,
            })
              .setLngLat(
                feature.geometry.coordinates as [number, number],
              )
              .setHTML(popupHtml(properties))
              .addTo(map!);
          });
          for (const layer of ['report-clusters', 'report-points']) {
            map.on('mouseenter', layer, () => {
              if (map) map.getCanvas().style.cursor = 'pointer';
            });
            map.on('mouseleave', layer, () => {
              if (map) map.getCanvas().style.cursor = '';
            });
          }
          map.on('moveend', () => scheduleLoadRef.current());
          map.on('zoomend', () => scheduleLoadRef.current());
          loadFeaturesRef.current();
        });
      })
      .catch(() => {
        if (!disposed) {
          setStatus('error');
          setMessage('Peta tidak dapat diinisialisasi.');
        }
      });
    return () => {
      disposed = true;
      abortRef.current?.abort();
      if (debounceRef.current !== null) window.clearTimeout(
        debounceRef.current,
      );
      popupRef.current?.remove();
      resizeObserver?.disconnect();
      map?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (mapRef.current?.isStyleLoaded()) scheduleLoad();
  }, [filters, scheduleLoad]);

  return (
    <div className="admin-maplibre-wrap">
      <div
        ref={containerRef}
        className="admin-maplibre"
        aria-label="Peta lokasi laporan"
      />
      <div
        className="admin-maplibre-status"
        aria-live="polite"
      >
        {status === 'error' ? (
          <span role="alert">{message}</span>
        ) : status === 'loading' ? (
          <span>{message}</span>
        ) : (
          <span>
            {count} titik ditampilkan{truncated
              ? ' (dibatasi 2.000 titik)'
              : ''}
          </span>
        )}
      </div>
    </div>
  );
}
