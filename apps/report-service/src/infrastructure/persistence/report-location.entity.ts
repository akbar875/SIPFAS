import {
  Column,
  Entity,
  Index,
  PrimaryColumn,
} from 'typeorm';

@Entity({ name: 'report_locations' })
export class ReportLocationRecord {
  @PrimaryColumn({ type: 'uuid' })
  id!: string;

  @Column({
    name: 'report_id',
    type: 'uuid',
    unique: true,
  })
  reportId!: string;

  @Index('IDX_report_locations_location', { spatial: true })
  @Column(
    {
      type: 'geometry',
      spatialFeatureType: 'Point',
      srid: 4326,
      nullable: false,
    },
  )
  location!: string;

  @Column({
    type: 'varchar',
    length: 500,
    nullable: false,
  })
  fullAddress!: string;

  @Column(
    {
      type: 'varchar',
      length: 500,
      name: 'location_detail',
      nullable: false,
    },
  )
  locationDetail!: string;

  @Column(
    {
      type: 'varchar',
      length: 16,
      name: 'geocode_status',
      default: 'MANUAL',
    },
  )
  geocodeStatus!: 'RESOLVED' | 'MANUAL' | 'UNAVAILABLE';

  @Column({ type: 'timestamptz', name: 'created_at' })
  createdAt!: Date;

  @Column({ type: 'timestamptz', name: 'updated_at' })
  updatedAt!: Date;
}
