import { formatCompactMoney, formatMoney, formatMonth } from '@/lib/format';
import type { OverviewDto, OverviewSpendDto } from '@/modules/reporting';

/*
 * Charts drawn on the server as SVG. Sizes are SVG attributes, never style attributes: the
 * production Content-Security-Policy blocks inline styles. Every chart has its exact figures beside it.
 */

type Money = { currencyCode: string; currencyScale: number };

/** Largest value as a number, for scaling only; at least 1 so an all-zero chart stays flat. */
const maxOf = (values: string[]) => Math.max(1, ...values.map(Number));

export function SpendChart({ overview }: { overview: OverviewDto }) {
  const { months, currencyCode, currencyScale } = overview;
  const max = maxOf(months.map((m) => m.total));
  const slot = 100 / months.length;
  const current = months.at(-1)?.month;
  return (
    <figure className="grid gap-3">
      <svg className="h-56 w-full overflow-hidden lg:h-80" role="img" aria-label={`Issued spend per month: ${months.map((m) => `${formatMonth(m.month, 'long')} ${formatMoney(m.total, currencyCode, currencyScale)}`).join(', ')}`}>
        {months.map((m, i) => {
          // 84 % of the height is the scale; the rest leaves room for the label above the tallest bar.
          const height = Math.max((Math.max(Number(m.total), 0) / max) * 84, 0);
          const x = i * slot;
          return (
            <g key={m.month} className="group">
              <title>{`${formatMonth(m.month, 'long')}: ${formatMoney(m.total, currencyCode, currencyScale)} in ${m.poCount} ${m.poCount === 1 ? 'order' : 'orders'}`}</title>
              <rect x={`${x}%`} y="0" width={`${slot}%`} height="100%" className="fill-transparent group-hover:fill-muted" />
              {height > 0 ? (
                <rect
                  x={`${x + slot * 0.24}%`}
                  y={`${100 - height}%`}
                  width={`${slot * 0.52}%`}
                  height={`${height + 8}%`}
                  rx="4"
                  className={m.month === current ? 'fill-highlight' : 'fill-chart'}
                />
              ) : null}
              <text x={`${x + slot / 2}%`} y={`${100 - height}%`} dy="-8" textAnchor="middle" className="tabular fill-foreground text-[13px] font-medium">
                {formatCompactMoney(m.total, currencyCode)}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="-mt-3 flex border-t pt-2 text-center text-xs text-muted-foreground" aria-hidden="true">
        {months.map((m) => (
          <span key={m.month} className="flex-1">
            {formatMonth(m.month)}
            {m.month === current ? <span className="block text-foreground">to date</span> : null}
          </span>
        ))}
      </div>
      <details className="text-sm">
        <summary className="w-fit cursor-pointer rounded-sm text-muted-foreground hover:text-foreground">Exact figures</summary>
        <table className="mt-2 w-full max-w-md">
          <thead className="text-left text-muted-foreground">
            <tr>
              <th className="py-1 font-medium">Month</th>
              <th className="py-1 text-right font-medium">Orders</th>
              <th className="py-1 text-right font-medium">Issued spend</th>
            </tr>
          </thead>
          <tbody>
            {months.map((m) => (
              <tr key={m.month} className="border-t">
                <td className="py-1">
                  {formatMonth(m.month, 'long')} {m.month.slice(0, 4)}
                </td>
                <td className="py-1 text-right">{m.poCount}</td>
                <td className="py-1 text-right">{formatMoney(m.total, currencyCode, currencyScale)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

export function RankedBars({ rows, label, currencyCode, currencyScale }: { rows: OverviewSpendDto[]; label: string } & Money) {
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">No purchase order was issued in this period.</p>;
  const max = maxOf(rows.map((r) => r.total));
  return (
    <ol className="grid gap-3.5" aria-label={label}>
      {rows.map((row) => (
        <li key={row.id} className="grid gap-1.5 text-sm">
          <div className="flex items-baseline justify-between gap-4">
            <span className="min-w-0 truncate" title={row.name}>
              {row.name}
            </span>
            <span className="tabular shrink-0 font-medium">{formatMoney(row.total, currencyCode, currencyScale)}</span>
          </div>
          <svg className="h-2 w-full" aria-hidden="true">
            <rect width="100%" height="100%" rx="4" className="fill-muted" />
            <rect width={`${Math.max((Number(row.total) / max) * 100, 1)}%`} height="100%" rx="4" className="fill-chart" />
          </svg>
        </li>
      ))}
    </ol>
  );
}
