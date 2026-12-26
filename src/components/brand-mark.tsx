/** The ProcureFlow mark: a purchase moving through its stages to the goods. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className}>
      <rect width="32" height="32" rx="7" className="fill-highlight" />
      <path d="M8 23V13a4 4 0 0 1 4-4h5a5 5 0 0 1 0 10h-5" fill="none" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="stroke-highlight-foreground" />
      <circle cx="23.5" cy="23" r="2.5" className="fill-highlight-foreground" />
    </svg>
  );
}
