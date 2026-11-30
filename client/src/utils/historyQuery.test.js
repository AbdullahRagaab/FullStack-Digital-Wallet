import { describe, expect, it } from 'vitest';
import { barHeight, buildHistoryParams, hasActiveFilters } from './historyQuery';

describe('buildHistoryParams', () => {
  it('keeps only page and limit when nothing is filtered', () => {
    expect(buildHistoryParams({})).toEqual({ page: 1, limit: 10 });
  });

  it('adds the filters that are set and trims the search text', () => {
    expect(buildHistoryParams({ page: 2, type: 'deposit', from: '2026-01-01', q: '  bob ', sort: 'oldest' })).toEqual({
      page: 2,
      limit: 10,
      type: 'deposit',
      from: '2026-01-01',
      q: 'bob',
      sort: 'oldest',
    });
  });

  it('treats type "all" and a blank search as no filter', () => {
    expect(buildHistoryParams({ type: 'all', q: '   ' })).toEqual({ page: 1, limit: 10 });
  });
});

describe('hasActiveFilters', () => {
  it('is false by default and true when something is set', () => {
    expect(hasActiveFilters({})).toBe(false);
    expect(hasActiveFilters({ type: 'withdraw' })).toBe(true);
    expect(hasActiveFilters({ q: 'x' })).toBe(true);
  });
});

describe('barHeight', () => {
  it('scales to the biggest value and hides empty bars', () => {
    expect(barHeight(50, 100)).toBe(50);
    expect(barHeight(0, 100)).toBe(0);
    expect(barHeight(1, 1000)).toBe(4);
    expect(barHeight(5, 0)).toBe(0);
  });
});
