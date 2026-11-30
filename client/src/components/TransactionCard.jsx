import useAuthStore from '../store/authStore';

const TransactionCard = ({ tx }) => {
  const userId = useAuthStore((state) => state.user?.id);
  // The history API sends the direction. Raw transactions (dashboard) are worked out here.
  const sentByMe =
    tx.direction !== undefined
      ? tx.direction === 'out'
      : tx.type === 'withdraw' || (tx.type === 'transfer' && tx.fromUser === userId);
  const label = tx.type === 'transfer' ? (sentByMe ? 'Sent' : 'Received') : tx.type;

  return (
    <div className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 shadow-sm transition-all">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold capitalize text-slate-800 dark:text-slate-200">{label}</p>
        <p className={`text-sm font-bold ${sentByMe ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
          {sentByMe ? '-' : '+'}${tx.amount?.toFixed(2)}
        </p>
      </div>
      <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
        {tx.counterpart && (
          <p>
            {sentByMe ? 'To' : 'From'}: {tx.counterpart.name} ({tx.counterpart.email})
          </p>
        )}
        <p>Status: {tx.status}</p>
        {tx.reference && <p>Reference: {tx.reference}</p>}
        <p>{new Date(tx.createdAt).toLocaleString()}</p>
      </div>
    </div>
  );
};

export default TransactionCard;
