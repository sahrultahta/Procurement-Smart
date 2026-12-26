import type { ReactNode } from 'react';
import { getRequestContext } from '@/server/request-context';
import { AdminTabs } from './_components/admin-tabs';

/**
 * Administration area. Hiding it from non-admins is a usability measure only: every
 * query and Server Action below checks permissions itself through the runner.
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const { actor } = await getRequestContext();
  const canManageUsers = actor?.permissions.has('admin.users') ?? false;
  const canManageSettings = actor?.permissions.has('admin.settings') ?? false;
  const canManagePolicies = actor?.permissions.has('admin.approvalPolicies') ?? false;

  if (!canManageUsers && !canManageSettings && !canManagePolicies) {
    return (
      <div className="grid gap-2">
        <h1 className="text-2xl font-semibold">Access denied</h1>
        <p className="text-muted-foreground">Administration is available to administrators only.</p>
      </div>
    );
  }

  return (
    <div className="grid gap-6">
      <AdminTabs
        tabs={[
          ...(canManageUsers ? [{ href: '/admin/users', label: 'Users' }] : []),
          ...(canManageSettings ? [{ href: '/admin/departments', label: 'Departments' }, { href: '/admin/settings', label: 'Settings' }] : []),
          ...(canManagePolicies ? [{ href: '/admin/approval-policy', label: 'Approval policy' }] : []),
        ]}
      />
      {children}
    </div>
  );
}
