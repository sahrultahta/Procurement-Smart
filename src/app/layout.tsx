import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { connection } from 'next/server';
import type { ReactNode } from 'react';
import { THEME_COOKIE, themeOf } from '@/lib/theme';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'ProcureFlow', template: '%s · ProcureFlow' },
  description: 'Open-source procurement workflow system',
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Render every page per request: the Content-Security-Policy nonce set in proxy.ts
  // can only be applied to dynamically rendered pages (Next.js CSP guide).
  await connection();
  const theme = themeOf((await cookies()).get(THEME_COOKIE)?.value);
  return (
    <html lang="en" className={theme === 'dark' ? 'dark' : undefined} suppressHydrationWarning>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
