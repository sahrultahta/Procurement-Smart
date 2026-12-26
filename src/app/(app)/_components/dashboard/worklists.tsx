import Link from 'next/link';
import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { formatDate, formatMoney, formatTimestamp } from '@/lib/format';
import { approvalInbox } from '@/modules/approvals';
import { listPurchaseOrders, listReceivableOrders } from '@/modules/purchasing';
import { searchAudit } from '@/modules/reporting';
import { listRequisitions } from '@/modules/requisitions';
import { listSuppliers } from '@/modules/suppliers';
import { getRequestContext } from '@/server/request-context';
import { runQuery } from '@/shared/application/runner';
import { PoStatusBadge } from '../../purchase-orders/_components/po-status';
import { RequisitionStatusBadge } from '../../requisitions/_components/requisition-status';
import { SupplierStatusBadge } from '../../suppliers/_components/supplier-status';
import { Panel } from './panel';

/*
 * What the signed-in person can act on, one list per permission. Every list is the first rows of the
 * page it links to, read through the same query, so it shows nothing that page would not.
 */

const ROWS = 5;

type Row = { id: string; href: string; code: string; title: string; detail: string; aside: ReactNode };

function WorkPanel({ title, note, href, action, empty, rows, error }: { title: string; note?: string; href: string; action: string; empty: string; rows: Row[]; error?: string | undefined }) {
  return (
    <Panel title={title} {...(note ? { note } : {})} href={href} action={action}>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="divide-y">
          {rows.map((row) => (
            <li key={row.id} className="flex items-start justify-between gap-4 py-3 text-sm first:pt-0 last:pb-0">
              <div className="min-w-0">
                <Link prefetch={false} href={row.href} className="font-medium text-brand underline-offset-4 hover:underline">
                  {row.code}
                </Link>
                <p className="truncate">{row.title}</p>
                <p className="text-muted-foreground">{row.detail}</p>
              </div>
              <div className="shrink-0 text-right">{row.aside}</div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

const documentHref = (type: string, id: string) => (type === 'purchase_order' ? `/purchase-orders/${id}` : `/requisitions/${id}`);

export async function ApprovalsWaiting({ timezone }: { timezone: string }) {
  const result = await runQuery(await getRequestContext(), approvalInbox, { limit: ROWS });
  return (
    <WorkPanel
      title="Waiting for your decision"
      note="Oldest first."
      href="/approvals"
      action="All approvals"
      empty="Nothing is waiting for your decision."
      error={result.ok ? undefined : result.error.message}
      rows={(result.ok ? result.data.items : []).map((item) => ({
        id: `${item.approvalRequestId}-${item.stepNo}`,
        href: documentHref(item.documentType, item.documentId),
        code: item.documentNumber,
        title: item.documentTitle,
        detail: `${item.submittedBy}, since ${formatTimestamp(item.waitingSince, timezone)}`,
        aside: <span className="tabular font-medium">{formatMoney(item.amount, item.currencyCode, item.currencyScale)}</span>,
      }))}
    />
  );
}

export async function DeliveriesExpected() {
  const result = await runQuery(await getRequestContext(), listReceivableOrders, { limit: ROWS });
  return (
    <WorkPanel
      title="Orders waiting for goods"
      href="/goods-receipts"
      action="Record a receipt"
      empty="No purchase order is waiting for goods."
      error={result.ok ? undefined : result.error.message}
      rows={(result.ok ? result.data.items : []).map((po) => ({
        id: po.id,
        href: `/purchase-orders/${po.id}`,
        code: po.number,
        title: po.supplierName,
        detail: `${po.expectedDeliveryDate ? `Expected ${formatDate(po.expectedDeliveryDate)}, ` : ''}${po.openLines} of ${po.lineCount} lines open`,
        aside: <PoStatusBadge status={po.status} />,
      }))}
    />
  );
}

/** The latest requisitions the person can see: a requester's own. */
export async function LatestRequisitions() {
  const result = await runQuery(await getRequestContext(), listRequisitions, { limit: ROWS });
  return (
    <WorkPanel
      title="Your latest requisitions"
      href="/requisitions"
      action="All requisitions"
      empty="You have not asked for anything yet. Start with New requisition."
      error={result.ok ? undefined : result.error.message}
      rows={(result.ok ? result.data.items : []).map((r) => ({
        id: r.id,
        href: `/requisitions/${r.id}`,
        code: r.number,
        title: r.title,
        detail: `${formatMoney(r.estimatedTotal, r.currencyCode, r.currencyScale)}, needed by ${formatDate(r.neededBy)}`,
        aside: <RequisitionStatusBadge status={r.status} />,
      }))}
    />
  );
}

export async function OrdersToIssue() {
  const result = await runQuery(await getRequestContext(), listPurchaseOrders, { status: 'approved', limit: ROWS });
  return (
    <WorkPanel
      title="Orders to issue"
      note="Approved, not yet sent to the supplier."
      href="/purchase-orders?status=approved"
      action="All approved orders"
      empty="Every approved order has been issued."
      error={result.ok ? undefined : result.error.message}
      rows={(result.ok ? result.data.items : []).map((po) => ({
        id: po.id,
        href: `/purchase-orders/${po.id}`,
        code: po.number,
        title: po.supplierName,
        detail: `For ${po.requisitionNumber}`,
        aside: <span className="tabular font-medium">{formatMoney(po.total, po.currencyCode, po.currencyScale)}</span>,
      }))}
    />
  );
}

export async function SuppliersToReview() {
  const result = await runQuery(await getRequestContext(), listSuppliers, { status: 'pending_review', limit: ROWS });
  return (
    <WorkPanel
      title="Suppliers to review"
      note="Buyers cannot order from them until they are approved."
      href="/suppliers?status=pending_review"
      action="All pending suppliers"
      empty="No supplier is waiting for review."
      error={result.ok ? undefined : result.error.message}
      rows={(result.ok ? result.data.items : []).map((s) => ({
        id: s.id,
        href: `/suppliers/${s.id}`,
        code: s.code,
        title: s.legalName,
        detail: [s.city, s.countryCode].filter(Boolean).join(', '),
        aside: <SupplierStatusBadge status={s.status} />,
      }))}
    />
  );
}

export async function RecentActivity({ timezone }: { timezone: string }) {
  const result = await runQuery(await getRequestContext(), searchAudit, { limit: ROWS });
  return (
    <Panel title="Latest activity" note="The newest entries of the audit trail." href="/audit" action="Audit trail">
      {!result.ok ? (
        <p role="alert" className="text-sm text-destructive">
          {result.error.message}
        </p>
      ) : (
        <ul className="divide-y">
          {result.data.items.map((event) => (
            <li key={event.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-3 text-sm first:pt-0 last:pb-0">
              <span>
                {event.actor} <Badge variant="neutral">{event.action}</Badge>
              </span>
              <span className="text-muted-foreground">{formatTimestamp(event.occurredAt, timezone)}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
