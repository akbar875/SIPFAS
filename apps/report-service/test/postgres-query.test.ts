import {
  describe,
  expect,
  it,
} from 'vitest';
import { postgresSql } from '../src/index.js';

describe('PostgreSQL query parameters', () => {
  it('numbers portable placeholders in order', () => {
    expect(
      postgresSql(
        'SELECT * FROM reports WHERE id = ? AND status = ?',
      ),
    ).toBe(
      'SELECT * FROM reports WHERE id = $1 AND status = $2',
    );
  });
});
