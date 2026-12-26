import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/lib/format';
import { todayIn } from '@/modules/organization';
import { reportOverview } from '@/modules/reporting';
import { getOrganization } from '@/server/organization-profile';
import { getRequestContext } from '@/server/request-context';
import { runQuery } from '@/shared/application/runner';
import { Overview } from './_components/dashboard/overview';
import { ApprovalsWaiting, DeliveriesExpected, LatestRequisitions, OrdersToIssue, RecentActivity, SuppliersToReview } from './_components/dashboard/worklists';

export const metadata: Metadata = { title: 'Overview' };

/** The dashboard: what the person can act on, and the figures if their role reads reports. */
export default async function HomePage() {
  const request = await getRequestContext();
  const { actor } = request;
  if (!actor) return null; // the layout already redirects
  const can = (permission: Parameters<typeof actor.permissions.has>[0]) => actor.permissions.has(permission);
  const { orgName, timezone } = await getOrganization();
  const overview = can('report.view') ? await runQuery(request, reportOverview, {}) : null;

  const worklists = (
    <div className="grid items-start gap-6 lg:grid-cols-2 lg:[&>:only-child]:col-span-2">
      {can('approval.decide') ? <ApprovalsWaiting timezone={timezone} /> : null}
      {can('po.create') ? <OrdersToIssue /> : null}
      {can('supplier.review') ? <SuppliersToReview /> : null}
      {can('receipt.create') ? <DeliveriesExpected /> : null}
      {can('requisition.create') ? <LatestRequisitions /> : null}
      {can('audit.read') ? <RecentActivity timezone={timezone} /> : null}
    </div>
  );

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="grid gap-1">
          <h1 className="text-2xl font-semibold">Welcome, {actor.name}</h1>
          <p className="text-sm text-muted-foreground">
            {orgName}, {formatDate(todayIn(timezone, new Date()))}
          </p>
        </div>
        {can('requisition.create') ? (
          <Button asChild>
            <Link href="/requisitions/new">New requisition</Link>
          </Button>
        ) : null}
      </div>

      {actor.roles.length === 0 ? <p className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">You have no roles yet. Ask an administrator to assign one.</p> : null}

      {overview?.ok ? (
        <Overview overview={overview.data} timezone={timezone}>
          {worklists}
        </Overview>
      ) : (
        worklists
      )}
      {overview && !overview.ok ? (
        <p role="alert" className="text-sm text-destructive">
          {overview.error.message}
        </p>
      ) : null}
    </div>
  );
}
