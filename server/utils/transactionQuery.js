import User from '../models/User.js';

const TYPES = ['deposit', 'withdraw', 'transfer'];
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isDay = (value) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));

// Reads page, filter and search options from the query string.
// Returns { error } for bad input, otherwise { options }.
export const parseHistoryQuery = (query = {}) => {
  const options = { page: 1, limit: 10, type: null, from: null, to: null, q: '', sort: 'newest' };
  for (const key of ['page', 'limit', 'type', 'from', 'to', 'q', 'sort']) {
    if (query[key] !== undefined && typeof query[key] !== 'string') {
      return { error: `Invalid ${key}` };
    }
  }
  if (query.page !== undefined) {
    const page = Number(query.page);
    if (!Number.isInteger(page) || page < 1 || page > 100000) return { error: 'Invalid page' };
    options.page = page;
  }
  if (query.limit !== undefined) {
    const limit = Number(query.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) return { error: 'limit must be between 1 and 50' };
    options.limit = limit;
  }
  if (query.type && query.type !== 'all') {
    if (!TYPES.includes(query.type)) return { error: 'Invalid type' };
    options.type = query.type;
  }
  for (const key of ['from', 'to']) {
    if (query[key]) {
      if (!isDay(query[key])) return { error: `${key} must be a date like 2026-01-31` };
      options[key] = query[key];
    }
  }
  if (options.from && options.to && options.from > options.to) {
    return { error: 'from must be before to' };
  }
  if (query.q) {
    const q = query.q.trim();
    if (q.length > 50) return { error: 'Search text is too long' };
    options.q = q;
  }
  if (query.sort) {
    if (!['newest', 'oldest'].includes(query.sort)) return { error: 'Invalid sort' };
    options.sort = query.sort;
  }
  return { options };
};

// Builds the MongoDB filter. A user only ever sees their own transactions.
export const buildHistoryFilter = async (userId, options) => {
  const and = [{ $or: [{ fromUser: userId }, { toUser: userId }] }];
  if (options.type) and.push({ type: options.type });
  if (options.from) and.push({ createdAt: { $gte: new Date(`${options.from}T00:00:00.000Z`) } });
  if (options.to) and.push({ createdAt: { $lte: new Date(`${options.to}T23:59:59.999Z`) } });
  if (options.q) {
    const regex = new RegExp(escapeRegex(options.q), 'i');
    const people = await User.find({ $or: [{ name: regex }, { email: regex }] })
      .select('_id')
      .limit(100);
    const ids = people.map((p) => p._id);
    const search = [{ reference: regex }];
    if (ids.length) search.push({ fromUser: { $in: ids } }, { toUser: { $in: ids } });
    if (/^\d+(\.\d{1,2})?$/.test(options.q)) search.push({ amountCents: Math.round(Number(options.q) * 100) });
    and.push({ $or: search });
  }
  return { $and: and };
};

// Direction from the point of view of the current user.
export const describe = (tx, userId) => {
  const mine = String(userId);
  const sent = tx.type === 'withdraw' || (tx.type === 'transfer' && String(tx.fromUser?._id || tx.fromUser) === mine);
  const other = tx.type === 'transfer' ? (sent ? tx.toUser : tx.fromUser) : null;
  return {
    _id: tx._id,
    type: tx.type,
    amount: tx.amountCents / 100,
    amountCents: tx.amountCents,
    status: tx.status,
    reference: tx.reference || '',
    createdAt: tx.createdAt,
    direction: sent ? 'out' : 'in',
    counterpart: other && other.email ? { name: other.name, email: other.email } : null,
  };
};

const csvText = (value) => {
  let text = String(value ?? '');
  // Stop spreadsheets from running a cell as a formula.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

export const toCsv = (rows) => {
  const header = 'date,type,direction,amount,counterpart,reference,status';
  const lines = rows.map((r) =>
    [
      csvText(new Date(r.createdAt).toISOString()),
      csvText(r.type),
      csvText(r.direction),
      ((r.direction === 'out' ? -r.amountCents : r.amountCents) / 100).toFixed(2),
      csvText(r.counterpart?.email || ''),
      csvText(r.reference),
      csvText(r.status),
    ].join(','),
  );
  return [header, ...lines].join('\n') + '\n';
};
