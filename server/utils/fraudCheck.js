import Transaction from '../models/Transaction.js';

export const DAILY_DEPOSIT_LIMIT = 10000;

// Simulated deposits are capped per user per rolling 24 hours.
export const fraudCheck = async (user, amountCents) => {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [row] = await Transaction.aggregate([
    { $match: { type: 'deposit', toUser: user._id, createdAt: { $gte: since } } },
    { $group: { _id: null, total: { $sum: '$amountCents' } } },
  ]);
  const depositedToday = row ? row.total : 0;
  return depositedToday + amountCents <= DAILY_DEPOSIT_LIMIT * 100;
};
