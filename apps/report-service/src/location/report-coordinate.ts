import { DomainError } from '@sipfas/shared-types';

export class ReportCoordinate {
  private constructor(
    readonly latitude: number,
    readonly longitude: number,
  ) {}

  static create(latitude: number, longitude: number): ReportCoordinate {
    if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
      throw new DomainError('INVALID_COORDINATE', 'Latitude berada di luar rentang yang valid.');
    }
    if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      throw new DomainError('INVALID_COORDINATE', 'Longitude berada di luar rentang yang valid.');
    }
    return new ReportCoordinate(latitude, longitude);
  }
}
