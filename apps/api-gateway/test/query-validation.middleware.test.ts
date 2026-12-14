import {
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import type { Request, Response } from 'express';
import {
  queryValidationMiddleware,
} from '../src/query-validation.middleware.js';

describe('query validation', () => {
  it.each(
    [
      { search: ['one', 'two'] },
      { search: { $ne: '' } },
      { 'search[$ne]': '' },
    ],
  )(
    'rejects ambiguous or structured filters: %j',
    (query) => {
      const next = vi.fn();
      const response = {
        status: vi.fn().mockReturnThis(),
        json: vi.fn(),
      };
      queryValidationMiddleware(
        { query } as unknown as Request,
        response as unknown as Response,
        next,
      );
      expect(response.status).toHaveBeenCalledWith(422);
      expect(next).not.toHaveBeenCalled();
    },
  );
  it('preserves scalar search text for parameterized queries', () => {
    const next = vi.fn();
    queryValidationMiddleware(
      {
        query: { search: "' OR 1=1 --", page: '1' },
      } as unknown as Request,
      {} as Response,
      next,
    );
    expect(next).toHaveBeenCalledOnce();
  });
});
