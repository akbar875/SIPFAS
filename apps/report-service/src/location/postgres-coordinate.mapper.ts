import { ReportCoordinate } from './report-coordinate.js';

/** PostGIS POINT and GeoJSON both use [longitude, latitude] axis order. */
export function toLongitudeLatitudeWkt(latitude: number, longitude: number): string {
  const coordinate = ReportCoordinate.create(latitude, longitude);
  return `POINT(${coordinate.longitude.toFixed(8)} ${coordinate.latitude.toFixed(8)})`;
}

export function fromLongitudeLatitude(latitude: number, longitude: number): { latitude: number; longitude: number } {
  const coordinate = ReportCoordinate.create(latitude, longitude);
  return { latitude: coordinate.latitude, longitude: coordinate.longitude };
}
