import { Repository } from 'typeorm';
import {
  ReportCoordinate,
} from '../../location/report-coordinate.js';
import {
  ReportLocationRecord,
} from './report-location.entity.js';

export interface ReportLocationViewport {
  west: number;
  south: number;
  east: number;
  north: number;
}

export interface ReportLocationPoint {
  reportId: string;
  latitude: number;
  longitude: number;
}

/**
 * Uses PostGIS' GiST index and explicit X/Y accessors for
 * longitude/latitude safety.
 */
export class TypeOrmReportLocationReader {
  /**
   * Initializes the dependencies and starting state for type orm report
   * location reader.
   */
  constructor(
    private readonly repository: Repository<ReportLocationRecord>,
  ) {}

  /** Looks up in viewport. */
  async findInViewport(
    viewport: ReportLocationViewport,
  ): Promise<ReportLocationPoint[]> {
    const southWest = ReportCoordinate.create(
      viewport.south,
      viewport.west,
    );
    const northEast = ReportCoordinate.create(
      viewport.north,
      viewport.east,
    );
    if (
      southWest.latitude >= northEast.latitude ||
      southWest.longitude >= northEast.longitude
    )
      return [];
    const polygon =
      'POLYGON((' +
      `${southWest.longitude}` +
      ' ' +
      `${southWest.latitude}` +
      ', ' +
      `${northEast.longitude}` +
      ' ' +
      `${southWest.latitude}` +
      ', ' +
      `${northEast.longitude}` +
      ' ' +
      `${northEast.latitude}` +
      ', ' +
      `${southWest.longitude}` +
      ' ' +
      `${northEast.latitude}` +
      ', ' +
      `${southWest.longitude}` +
      ' ' +
      `${southWest.latitude}` +
      '))';
    const rows = await this.repository
      .createQueryBuilder('reportLocation')
      .select('reportLocation.report_id', 'reportId')
      .addSelect('ST_Y(reportLocation.location)', 'latitude')
      .addSelect('ST_X(reportLocation.location)', 'longitude')
      .where(
        'ST_Within(reportLocation.location, ST_GeomFromText(:polygon, 4326))',
        { polygon },
      )
      .getRawMany<{
        reportId: string;
        latitude: string | number;
        longitude: string | number;
      }>();
    return rows.map((row) => ({
      reportId: row.reportId,
      latitude: Number(row.latitude),
      longitude: Number(row.longitude),
    }));
  }
}
