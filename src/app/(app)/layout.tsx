import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { ThemeButton } from '@/components/theme-button';
import { THEME_COOKIE, themeOf } from '@/lib/theme';
import { ROLE_LABELS } from '@/modules/identity';
import { PO_READ_PERMISSIONS } from '@/modules/purchasing';
import { REQUISITION_READ_PERMISSIONS } from '@/modules/requisitions';
import { getRequestContext } from '@/server/request-context';
import { AppSidebar, type NavGroup, type NavIcon } from './_components/app-sidebar';
import { signOutAction } from './actions';

/**
 * Shell for every signed-in page. The session is validated here against the
 * database (proxy.ts only does an optimistic cookie check). Each Server Action
 * and query still re-checks on its own through the command runner.
 */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const { actor } = await getRequestContext();
  if (!actor) redirect('/sign-in');
  const theme = themeOf((await cookies()).get(THEME_COOKIE)?.value);

  const can = (...permissions: readonly Parameters<typeof actor.permissions.has>[0][]) => permissions.some((p) => actor.permissions.has(p));
  const link = (show: boolean, href: string, label: string, icon: NavIcon) => (show ? [{ href, label, icon }] : []);
  const groups: NavGroup[] = [
    { title: null, links: link(true, '/', 'Overview', 'overview') },
    {
      title: 'Purchasing',
      links: [
        ...link(can(...REQUISITION_READ_PERMISSIONS), '/requisitions', 'Requisitions', 'requisitions'),
        ...link(can('approval.decide'), '/approvals', 'Approvals', 'approvals'),
        ...link(can('rfq.read'), '/rfqs', 'RFQs', 'rfqs'),
        ...link(can(...PO_READ_PERMISSIONS), '/purchase-orders', 'Purchase orders', 'orders'),
        ...link(can('receipt.read', 'receipt.create'), '/goods-receipts', 'Receiving', 'receiving'),
        ...link(can('supplier.read'), '/suppliers', 'Suppliers', 'suppliers'),
      ],
    },
    {
      title: 'Control',
      links: [
        ...link(can('report.view'), '/reports', 'Reports', 'reports'),
        ...link(can('audit.read'), '/audit', 'Audit', 'audit'),
        ...link(can('admin.users', 'admin.settings'), '/admin', 'Admin', 'admin'),
      ],
    },
    { title: 'You', links: link(true, '/account', 'My account', 'account') },
  ].filter((group) => group.links.length > 0);

  return (
    <div className="min-h-screen bg-canvas lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <AppSidebar groups={groups}>
        <div>
          <p className="font-medium" data-testid="signed-in-as">
            {actor.name}
          </p>
          <p className="text-xs text-sidebar-muted">{actor.roles.map((role) => ROLE_LABELS[role]).join(', ') || 'No role yet'}</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <form action={signOutAction}>
            <button type="submit" className="min-h-9 rounded-md font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-highlight">
              Sign out
            </button>
          </form>
          <ThemeButton
            initial={theme}
            className="min-h-9 rounded-md text-sidebar-muted underline-offset-4 hover:text-sidebar-foreground hover:underline focus-visible:outline-2 focus-visible:outline-highlight"
          />
        </div>
      </AppSidebar>
      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
    </div>
  );
}
