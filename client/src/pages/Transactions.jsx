import { useCallback, useEffect, useState } from 'react';
import ActivityChart from '../components/ActivityChart';
import Button from '../components/Button';
import TransactionCard from '../components/TransactionCard';
import { downloadTransactionsCsv, getStats, getTransactions } from '../services/transactionService';
import { buildHistoryParams, hasActiveFilters } from '../utils/historyQuery';

const emptyFilters = { type: 'all', from: '', to: '', q: '', sort: 'newest' };
const fieldClass =
  'rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-700 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-500 focus:outline-none';

const Transactions = () => {
  const [filters, setFilters] = useState(emptyFilters);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, pages: 1 });
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  // Wait a moment after typing before searching.
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((prev) => (prev.q === search ? prev : { ...prev, q: search }));
      setPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    getStats(14)
      .then(({ data: result }) => setStats(result))
      .catch(() => setStats(null));
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        setLoading(true);
        setError('');
        const { data: result } = await getTransactions(buildHistoryParams({ ...filters, page }));
        if (active) setData(result);
      } catch (err) {
        if (active) setError(err.response?.data?.message || 'Could not load transactions. Please try again.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [filters, page]);

  const update = (key) => (event) => {
    setFilters((prev) => ({ ...prev, [key]: event.target.value }));
    setPage(1);
  };

  const reset = () => {
    setFilters(emptyFilters);
    setSearch('');
    setPage(1);
  };

  const exportCsv = useCallback(async () => {
    try {
      setExporting(true);
      await downloadTransactionsCsv(buildHistoryParams({ ...filters, page: 1 }));
    } catch {
      setError('Could not export the CSV file.');
    } finally {
      setExporting(false);
    }
  }, [filters]);

  const filtered = hasActiveFilters(filters);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Transactions</h1>
        <Button variant="secondary" onClick={exportCsv} disabled={exporting || data.total === 0}>
          {exporting ? 'Exporting...' : 'Export CSV'}
        </Button>
      </div>

      <ActivityChart stats={stats} />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <input
          type="search"
          aria-label="Search transactions"
          placeholder="Search name, email, reference, amount"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={`${fieldClass} sm:col-span-2`}
        />
        <select aria-label="Type" value={filters.type} onChange={update('type')} className={fieldClass}>
          <option value="all">All types</option>
          <option value="deposit">Deposits</option>
          <option value="withdraw">Withdrawals</option>
          <option value="transfer">Transfers</option>
        </select>
        <input type="date" aria-label="From date" value={filters.from} onChange={update('from')} className={fieldClass} />
        <input type="date" aria-label="To date" value={filters.to} onChange={update('to')} className={fieldClass} />
        <select aria-label="Sort" value={filters.sort} onChange={update('sort')} className={fieldClass}>
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
        </select>
        {(filtered || search) && (
          <button type="button" onClick={reset} className="text-left text-sm font-medium text-blue-600 dark:text-blue-400">
            Clear filters
          </button>
        )}
      </div>

      {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
      {loading && <p className="text-slate-600 dark:text-slate-400">Loading...</p>}
      {!loading && !error && data.items.length === 0 && (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {filtered ? 'No transactions match these filters.' : 'No transactions yet.'}
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {data.items.map((tx) => (
          <TransactionCard key={tx._id} tx={tx} />
        ))}
      </div>

      {data.total > 0 && (
        <div className="flex items-center justify-between gap-3 pt-2 text-sm text-slate-600 dark:text-slate-400">
          <span>
            Page {data.page} of {data.pages} ({data.total} total)
          </span>
          <div className="flex gap-2">
            <Button variant="secondary" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>
              Previous
            </Button>
            <Button variant="secondary" disabled={page >= data.pages || loading} onClick={() => setPage((p) => p + 1)}>
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Transactions;
