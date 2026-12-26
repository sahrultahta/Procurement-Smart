'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

export function AdminTabs({ tabs }: { tabs: { href: string; label: string }[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Administration" className="flex gap-6 overflow-x-auto border-b text-sm">
      {tabs.map((tab) => {
        const current = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={current ? 'page' : undefined}
            className={cn('-mb-px shrink-0 border-b-2 py-2.5', current ? 'border-highlight font-semibold' : 'border-transparent text-muted-foreground hover:text-foreground')}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
