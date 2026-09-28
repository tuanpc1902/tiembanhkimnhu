'use client';

import { usePathname } from 'next/navigation';

/** On phones the 13 admin links collapse into one menu; re-keying on the route closes it after each navigation. */
export function AdminMobileNav({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <details key={pathname} className="md:hidden">
      <summary className="cursor-pointer list-none rounded-lg border border-cocoa/20 bg-surface px-3 py-2 text-sm font-semibold">☰ Menu quản trị</summary>
      <nav className="mt-2 flex flex-col gap-1">{children}</nav>
    </details>
  );
}
