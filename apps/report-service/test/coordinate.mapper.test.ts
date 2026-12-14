import {
  describe,
  expect,
  it,
} from 'vitest';
import {
  fromLongitudeLatitude,
  toLongitudeLatitudeWkt,
} from '../src/index.js';

describe('PostgreSQL coordinate mapping', () => {
  it((
    "keeps longitude first in POINT WKT and preserves latitude/longitude " +
    "on read"
  ), () => {
    expect(
      toLongitudeLatitudeWkt(-6.4025, 106.7942),
    ).toBe('POINT(106.79420000 -6.40250000)');
    expect(fromLongitudeLatitude(-6.4025, 106.7942)).toEqual({
      latitude: -6.4025,
      longitude: 106.7942,
    });
  });
});
