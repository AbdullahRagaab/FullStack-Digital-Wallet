import Wallet from '../models/Wallet.js';
import Transaction from '../models/Transaction.js';

// Older documents stored dollars as floating point numbers (balance, amount).
// This copies them into whole cents (balanceCents, amountCents). It only adds
// fields, never deletes the old ones, and does nothing once everything is converted.
export const migrateMoneyToCents = async () => {
  const wallets = await Wallet.collection.updateMany(
    { balanceCents: { $exists: false } },
    [
      {
        $set: {
          balanceCents: { $round: [{ $multiply: [{ $ifNull: ['$balance', 0] }, 100] }, 0] },
          history: {
            $map: {
              input: { $ifNull: ['$history', []] },
              as: 'h',
              in: {
                $mergeObjects: [
                  '$$h',
                  { amountCents: { $round: [{ $multiply: [{ $ifNull: ['$$h.amount', 0] }, 100] }, 0] } },
                ],
              },
            },
          },
        },
      },
    ],
  );
  const transactions = await Transaction.collection.updateMany(
    { amountCents: { $exists: false } },
    [{ $set: { amountCents: { $round: [{ $multiply: [{ $ifNull: ['$amount', 0] }, 100] }, 0] } } }],
  );
  return { wallets: wallets.modifiedCount, transactions: transactions.modifiedCount };
};
