import Transaction from '../models/Transaction.js';
import { buildHistoryFilter, describe, parseHistoryQuery, toCsv } from '../utils/transactionQuery.js';

const populateOptions = [
  { path: 'fromUser', select: 'name email' },
  { path: 'toUser', select: 'name email' },
];

export const listTransactions = async (req, res, next) => {
  try {
    const { options, error } = parseHistoryQuery(req.query);
    if (error) return res.status(400).json({ message: error });

    const filter = await buildHistoryFilter(req.user._id, options);
    const total = await Transaction.countDocuments(filter);
    const items = await Transaction.find(filter)
      .sort({ createdAt: options.sort === 'oldest' ? 1 : -1, _id: options.sort === 'oldest' ? 1 : -1 })
      .skip((options.page - 1) * options.limit)
      .limit(options.limit)
      .populate(populateOptions);

    res.json({
      items: items.map((tx) => describe(tx, req.user._id)),
      page: options.page,
      limit: options.limit,
      total,
      pages: Math.max(1, Math.ceil(total / options.limit)),
    });
  } catch (error) {
    next(error);
  }
};

export const exportTransactions = async (req, res, next) => {
  try {
    const { options, error } = parseHistoryQuery(req.query);
    if (error) return res.status(400).json({ message: error });

    const filter = await buildHistoryFilter(req.user._id, options);
    const items = await Transaction.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .limit(5000)
      .populate(populateOptions);

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="transactions.csv"');
    res.send(toCsv(items.map((tx) => describe(tx, req.user._id))));
  } catch (error) {
    next(error);
  }
};

// Money in and money out per day for the last N days (default 14).
export const getStats = async (req, res, next) => {
  try {
    const days = req.query.days === undefined ? 14 : Number(req.query.days);
    if (!Number.isInteger(days) || days < 1 || days > 90) {
      return res.status(400).json({ message: 'days must be between 1 and 90' });
    }
    const start = new Date();
    start.setUTCHours(0, 0, 0, 0);
    start.setUTCDate(start.getUTCDate() - (days - 1));

    const items = await Transaction.find({
      $or: [{ fromUser: req.user._id }, { toUser: req.user._id }],
      createdAt: { $gte: start },
      status: 'completed',
    }).limit(5000);

    const series = [];
    const byDay = new Map();
    for (let i = 0; i < days; i += 1) {
      const day = new Date(start);
      day.setUTCDate(start.getUTCDate() + i);
      const key = day.toISOString().slice(0, 10);
      const entry = { date: key, in: 0, out: 0 };
      byDay.set(key, entry);
      series.push(entry);
    }
    let totalIn = 0;
    let totalOut = 0;
    for (const tx of items) {
      const { direction } = describe(tx, req.user._id);
      const entry = byDay.get(tx.createdAt.toISOString().slice(0, 10));
      if (!entry) continue;
      if (direction === 'in') {
        entry.in = Math.round((entry.in + tx.amount) * 100) / 100;
        totalIn += tx.amount;
      } else {
        entry.out = Math.round((entry.out + tx.amount) * 100) / 100;
        totalOut += tx.amount;
      }
    }
    res.json({
      days,
      series,
      totalIn: Math.round(totalIn * 100) / 100,
      totalOut: Math.round(totalOut * 100) / 100,
    });
  } catch (error) {
    next(error);
  }
};
