'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { BrandMark } from '@/components/brand-mark';
import { cn } from '@/lib/utils';

export type NavIcon = 'overview' | 'requisitions' | 'approvals' | 'rfqs' | 'orders' | 'receiving' | 'suppliers' | 'reports' | 'audit' | 'admin' | 'account';
export type NavGroup = { title: string | null; links: { href: string; label: string; icon: NavIcon }[] };

const ICONS: Record<NavIcon, string> = {
  overview: 'M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 4v3h6V4z',
  requisitions: 'M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5',
  approvals: 'M5 12.5l4.5 4.5L19 7.5',
  rfqs: 'M4 5h16v11H9l-5 4zM8 9h8M8 12h5',
  orders: 'M4 5h2l2 10h9l2-7H7M9 19.5h.01M16 19.5h.01',
  receiving: 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8',
  suppliers: 'M4 20V9l6 3V9l6 3V4h4v16zM8 16h.01M12 16h.01M16 16h.01',
  reports: 'M4 20h16M7 16v-5M12 16V6M17 16v-8',
  audit: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zM9 12l2 2 4-4',
  admin: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  account: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 20c1-4 4-5 7-5s6 1 7 5',
};

function isCurrent(pathname: string, href: string): boolean {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * The navigation: a column on wide screens, a bar with a menu button on narrow ones. No prefetching,
 * here and on the dashboard: every page is dynamic, so it only adds a server request per visible link.
 */
export function AppSidebar({ groups, children }: { groups: NavGroup[]; children: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <header className="bg-sidebar text-sidebar-foreground lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:overflow-y-auto">
      <div className="flex h-14 shrink-0 items-center justify-between gap-4 px-4 lg:h-16">
        <Link prefetch={false} href="/" onClick={() => setOpen(false)} className="flex items-center gap-2.5 rounded-md font-semibold tracking-tight focus-visible:outline-2 focus-visible:outline-highlight">
          <BrandMark className="size-7" />
          ProcureFlow
        </Link>
        <button
          type="button"
          aria-expanded={open}
          aria-controls="app-menu"
          onClick={() => setOpen(!open)}
          className="h-10 rounded-md border border-sidebar-muted/40 px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-highlight lg:hidden"
        >
          {open ? 'Close menu' : 'Menu'}
        </button>
      </div>
      <div id="app-menu" className={cn('flex-1 flex-col gap-6 px-3 pt-2 pb-4 lg:flex', open ? 'flex' : 'hidden')}>
        <nav aria-label="Main" className="grid gap-5 text-sm">
          {groups.map((group) => (
            <div key={group.title ?? 'top'} className="grid gap-1">
              {group.title ? <p className="px-3 pb-0.5 text-xs text-sidebar-muted">{group.title}</p> : null}
              {group.links.map((link) => {
                const current = isCurrent(pathname, link.href);
                return (
                  <Link prefetch={false}
                    key={link.href}
                    href={link.href}
                    aria-current={current ? 'page' : undefined}
                    onClick={() => setOpen(false)}
                    className={cn(
                      'flex min-h-10 items-center gap-3 rounded-md px-3 transition-colors focus-visible:outline-2 focus-visible:outline-highlight lg:min-h-9',
                      current ? 'bg-highlight font-semibold text-highlight-foreground' : 'hover:bg-sidebar-accent',
                    )}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d={ICONS[link.icon]} />
                    </svg>
                    {link.label}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="mt-auto grid gap-3 border-t border-sidebar-accent px-3 pt-4 text-sm">{children}</div>
      </div>
    </header>
  );
}
