import Link from 'next/link';
import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatDate, formatMoney, formatMonth, formatTimestamp } from '@/lib/format';
import { OVERVIEW_LOOKBACK_DAYS, type OverviewDto } from '@/modules/reporting';
import { RankedBars, SpendChart } from './charts';
import { Panel } from './panel';
import { PurchaseLine } from './purchase-line';

/** "12% more than the same days of November", or why there is no comparison. */
function comparison(overview: OverviewDto): string {
  const now = Number(overview.monthToDate);
  const before = Number(overview.previousToDate);
  const previousMonth = formatMonth(overview.months.at(-2)?.month ?? overview.today.slice(0, 7), 'long');
  if (before <= 0) return `No order was issued in the same days of ${previousMonth}.`;
  const change = Math.round(((now - before) / before) * 100);
  if (change === 0) return `About the same as in the same days of ${previousMonth}.`;
  return `${Math.abs(change)}% ${change > 0 ? 'more' : 'less'} than in the same days of ${previousMonth}.`;
}

function Signal({ tone, value, children }: { tone: 'danger' | 'warning' | 'success'; value: string; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
      <Badge variant={tone} className="tabular mt-px min-w-12">
        {value}
      </Badge>
      <span className="text-sm">{children}</span>
    </li>
  );
}

const link = 'font-medium text-brand underline-offset-4 hover:underline';

/** The figures for procurement, finance, and auditors (report.view). */
export function Overview({ overview, timezone, children }: { overview: OverviewDto; timezone: string; children: ReactNode }) {
  const { currencyCode, currencyScale, today, from } = overview;
  const range = `${formatDate(from)} to ${formatDate(today)}`;
  return (
    <>
      <PurchaseLine overview={overview} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,3fr)]">
        <Panel title="Issued spend" note={`Purchase orders by issue date, tax included. Figures as of ${formatTimestamp(overview.asOf, timezone)}.`}>
          <div className="mb-6">
            <p className="tabular text-3xl font-semibold tracking-tight" data-testid="month-to-date">
              {formatMoney(overview.monthToDate, currencyCode, currencyScale)}
            </p>
            <p className="text-sm text-muted-foreground">
              in {formatMonth(today.slice(0, 7), 'long')} so far. {comparison(overview)}
            </p>
          </div>
          <SpendChart overview={overview} />
        </Panel>
        <div className="grid content-start gap-6">
        <Panel title="Needs a look">
          <ul className="divide-y">
            <Signal tone={overview.overdueCount > 0 ? 'danger' : 'success'} value={String(overview.overdueCount)}>
              {overview.overdueCount === 0 ? (
                'No order is past its expected delivery date.'
              ) : (
                <>
                  <Link prefetch={false} href="/reports/open-purchase-orders" className={link}>
                    {overview.overdueCount === 1 ? 'Order' : 'Orders'} past the expected date
                  </Link>
                  , still waiting for goods.
                </>
              )}
            </Signal>
            <Signal tone={overview.oldestApprovalDays === null ? 'success' : overview.oldestApprovalDays > 3 ? 'warning' : 'success'} value={overview.oldestApprovalDays === null ? '0' : `${overview.oldestApprovalDays} d`}>
              {overview.oldestApprovalDays === null ? (
                'Nothing waits for approval.'
              ) : (
                <>
                  The{' '}
                  <Link prefetch={false} href="/reports/approval-aging" className={link}>
                    longest open approval
                  </Link>{' '}
                  has waited this many days.
                </>
              )}
            </Signal>
            <Signal tone={overview.splitGroupCount > 0 ? 'warning' : 'success'} value={String(overview.splitGroupCount)}>
              {overview.splitGroupCount === 0 ? (
                `No possible split purchase in the last ${OVERVIEW_LOOKBACK_DAYS} days.`
              ) : (
                <>
                  <Link prefetch={false} href="/reports/split-purchases" className={link}>
                    Possible split {overview.splitGroupCount === 1 ? 'purchase' : 'purchases'}
                  </Link>{' '}
                  in the last {OVERVIEW_LOOKBACK_DAYS} days.
                </>
              )}
            </Signal>
            <Signal tone="success" value={overview.medianCycleHours === null ? '—' : `${Math.round(Number(overview.medianCycleHours))} h`}>
              {overview.medianCycleHours === null ? (
                `No requisition was approved in the last ${OVERVIEW_LOOKBACK_DAYS} days.`
              ) : (
                <>
                  <Link prefetch={false} href="/reports/cycle-time" className={link}>
                    Median time to approve
                  </Link>{' '}
                  a requisition, over {overview.cycleCount} in the last {OVERVIEW_LOOKBACK_DAYS} days.
                </>
              )}
            </Signal>
          </ul>
        </Panel>
        <Panel title="Spend by department" note={range} href={`/reports/spend-by-department?from=${from}&to=${today}`} action="Full report">
          <RankedBars rows={overview.departments} label="Spend by department" currencyCode={currencyCode} currencyScale={currencyScale} />
        </Panel>
        </div>
      </div>
      {children}
      <div className={overview.overdueOrders.length > 0 ? 'grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,3fr)]' : 'grid gap-6'}>
        {overview.overdueOrders.length > 0 ? (
          <Panel title="Late deliveries" note="The longest overdue first." href="/reports/open-purchase-orders" action="All open orders">
            <Table aria-label="Late deliveries">
              <TableHeader>
                <TableRow>
                  <TableHead>Purchase order</TableHead>
                  <TableHead>Supplier</TableHead>
                  <TableHead>Expected</TableHead>
                  <TableHead className="text-right">Outstanding</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {overview.overdueOrders.map((order) => (
                  <TableRow key={order.purchaseOrderId}>
                    <TableCell>
                      <Link prefetch={false} href={`/purchase-orders/${order.purchaseOrderId}`} className={link}>
                        {order.number}
                      </Link>
                    </TableCell>
                    <TableCell className="whitespace-normal">{order.supplierName}</TableCell>
                    <TableCell>{formatDate(order.expectedDeliveryDate)}</TableCell>
                    <TableCell className="text-right">{formatMoney(order.outstandingAmount, currencyCode, currencyScale)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Panel>
        ) : null}
        <Panel title="Spend by supplier" note={range} href={`/reports/spend-by-supplier?from=${from}&to=${today}`} action="Full report">
          <RankedBars rows={overview.suppliers} label="Spend by supplier" currencyCode={currencyCode} currencyScale={currencyScale} />
        </Panel>
      </div>
    </>
  );
}
