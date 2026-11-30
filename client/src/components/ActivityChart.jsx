import { barHeight } from '../utils/historyQuery';

const ActivityChart = ({ stats }) => {
  if (!stats) return null;
  const max = Math.max(1, ...stats.series.map((d) => Math.max(d.in, d.out)));
  const empty = stats.totalIn === 0 && stats.totalOut === 0;

  return (
    <div className="rounded-2xl bg-white dark:bg-slate-800 p-5 shadow dark:border dark:border-slate-700 transition-colors">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">Last {stats.days} days</p>
        <div className="flex gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span className="flex items-center gap-1"><i className="inline-block h-2 w-2 rounded-full bg-emerald-500" /> In ${stats.totalIn.toFixed(2)}</span>
          <span className="flex items-center gap-1"><i className="inline-block h-2 w-2 rounded-full bg-rose-500" /> Out ${stats.totalOut.toFixed(2)}</span>
        </div>
      </div>
      {empty ? (
        <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">No activity in this period.</p>
      ) : (
        <div className="mt-4 flex h-32 items-end gap-1" role="img" aria-label={`Money in and out for the last ${stats.days} days`}>
          {stats.series.map((day) => (
            <div key={day.date} className="flex h-full flex-1 items-end justify-center gap-px" title={`${day.date}  in $${day.in.toFixed(2)}  out $${day.out.toFixed(2)}`}>
              <div className="w-full rounded-t bg-emerald-500" style={{ height: `${barHeight(day.in, max)}%` }} />
              <div className="w-full rounded-t bg-rose-500" style={{ height: `${barHeight(day.out, max)}%` }} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ActivityChart;
