import Link from 'next/link';
import type { ReactNode } from 'react';
import { Card, CardContent } from '@/components/ui/card';

export function Panel({ title, note, href, action, children }: { title: string; note?: string; href?: string; action?: string; children: ReactNode }) {
  return (
    <Card className="gap-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4 px-6">
        <div className="grid gap-1">
          <h2 className="font-semibold">{title}</h2>
          {note ? <p className="text-sm text-muted-foreground">{note}</p> : null}
        </div>
        {href && action ? (
          <Link prefetch={false} href={href} className="text-sm font-medium text-brand underline-offset-4 hover:underline">
            {action}
          </Link>
        ) : null}
      </div>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
