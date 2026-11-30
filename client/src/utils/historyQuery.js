// Turns the filter form into query parameters. Empty values are left out.
export const buildHistoryParams = ({ page = 1, limit = 10, type = 'all', from = '', to = '', q = '', sort = 'newest' } = {}) => {
  const params = { page, limit };
  if (type && type !== 'all') params.type = type;
  if (from) params.from = from;
  if (to) params.to = to;
  if (q && q.trim()) params.q = q.trim();
  if (sort && sort !== 'newest') params.sort = sort;
  return params;
};

export const hasActiveFilters = ({ type = 'all', from = '', to = '', q = '' } = {}) =>
  type !== 'all' || Boolean(from) || Boolean(to) || Boolean(q && q.trim());

// Height in percent for a chart bar.
export const barHeight = (value, max) => (max > 0 && value > 0 ? Math.max(4, Math.round((value / max) * 100)) : 0);
