import type { Metadata } from 'next';
import Script from 'next/script';
import { THEME_INIT_SCRIPT } from '@/lib/theme-script';
import '../globals.css';

export const metadata: Metadata = { title: 'Quản trị', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: the inline script below sets data-theme on this element before hydration, on purpose.
    <html lang="vi" suppressHydrationWarning>
      <body className="min-h-screen antialiased">
        {/* Resolves light/dark before the first paint, so there is no flash of the wrong theme. next/script with
            beforeInteractive (not a plain <script> tag) is Next's documented way to run a script ahead of
            hydration; it also hoists itself into <head> regardless of where it's rendered. */}
        <Script id="theme-init" strategy="beforeInteractive" dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        {children}
      </body>
    </html>
  );
}
