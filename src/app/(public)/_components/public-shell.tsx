import type { ReactNode } from 'react';
import { BrandMark } from '@/components/brand-mark';

const STAGES = ['Request', 'Approve', 'Order', 'Receive'];

/** Signed-out pages: the form, beside what ProcureFlow does. */
export function PublicShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-canvas lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div className="flex flex-col justify-between gap-10 bg-sidebar px-6 py-6 text-sidebar-foreground lg:px-12 lg:py-10">
        <p className="flex items-center gap-2.5 font-semibold tracking-tight">
          <BrandMark className="size-8" />
          ProcureFlow
        </p>
        <div className="hidden max-w-md gap-10 lg:grid">
          <p className="text-4xl leading-tight font-semibold tracking-tight text-balance">Every purchase, from the first request to the goods on the shelf.</p>
          <ol className="flex" aria-label="Purchase stages">
            {STAGES.map((stage, i) => (
              <li key={stage} className="relative flex-1 pt-6 text-sm">
                {i < STAGES.length - 1 ? <span aria-hidden="true" className="absolute top-1.5 left-0 h-0.5 w-full bg-highlight" /> : null}
                <span aria-hidden="true" className="absolute top-0 left-0 size-3.5 rounded-full bg-highlight" />
                {stage}
              </li>
            ))}
          </ol>
        </div>
        <p className="hidden text-sm text-sidebar-muted lg:block">Nobody approves their own request, and every change is on record.</p>
      </div>
      <main className="flex items-center justify-center px-4 py-10 lg:min-h-screen">{children}</main>
    </div>
  );
}
