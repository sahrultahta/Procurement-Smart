import Link from 'next/link';
import { formatMoney } from '@/lib/format';
import type { OverviewDto, StageDto } from '@/modules/reporting';

/** Where the open purchases are, stage by stage: the dashboard's centrepiece. */
export function PurchaseLine({ overview }: { overview: OverviewDto }) {
  const { stages, currencyCode, currencyScale } = overview;
  const line: { label: string; unit: string; href: string; stage: StageDto }[] = [
    { label: 'Waiting for approval', unit: 'documents', href: '/reports/approval-aging', stage: stages.pendingApproval },
    { label: 'Approved, not issued', unit: 'orders', href: '/purchase-orders?status=approved', stage: stages.toIssue },
    { label: 'On order', unit: 'orders', href: '/reports/open-purchase-orders', stage: stages.onOrder },
    { label: 'Received this month', unit: 'receipts', href: '/reports/spend-by-supplier?basis=received', stage: stages.receivedThisMonth },
  ];
  return (
    <section aria-labelledby="purchase-line" className="rounded-lg border border-transparent bg-sidebar px-5 py-6 text-sidebar-foreground sm:px-7 dark:border-border dark:bg-card">
      <h2 id="purchase-line" className="font-semibold">
        Where purchases stand
      </h2>
      <ol className="mt-6 grid gap-6 md:grid-cols-4 md:gap-0">
        {line.map(({ label, unit, href, stage }, i) => (
          <li key={label} className="relative pl-8 md:pt-8 md:pl-0">
            {i < line.length - 1 ? (
              <span aria-hidden="true" className="absolute top-2 -bottom-8 left-[7px] w-0.5 bg-sidebar-muted/50 md:top-[7px] md:bottom-auto md:left-0 md:h-0.5 md:w-full" />
            ) : null}
            <span
              aria-hidden="true"
              className={`absolute top-0.5 left-0 size-4 rounded-full border-2 md:top-0 ${stage.count > 0 ? 'border-highlight bg-highlight' : 'border-sidebar-muted bg-sidebar dark:bg-card'}`}
            />
            <Link prefetch={false} href={href} className="group grid gap-0.5 rounded-md pr-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-highlight">
              <span className="text-sm text-sidebar-muted group-hover:text-sidebar-foreground group-hover:underline">{label}</span>
              <span className="tabular text-3xl font-semibold tracking-tight">
                {stage.count} <span className="text-base font-normal tracking-normal text-sidebar-muted">{stage.count === 1 ? unit.slice(0, -1) : unit}</span>
              </span>
              <span className="tabular text-sm">{formatMoney(stage.amount, currencyCode, currencyScale)}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
