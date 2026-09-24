'use client';

import { usePathname } from 'next/navigation';

/** The header lives in a layout that persists across navigation, so the <details> is re-keyed on each route to close it. */
export function MobileNav({ label, navLabel, children }: { label: string; navLabel: string; children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <details key={pathname} className="relative min-[1440px]:hidden">
      <summary aria-label={label} className="cursor-pointer list-none rounded-full border border-cocoa/20 px-3 py-1.5 text-sm">
        ☰
      </summary>
      <nav aria-label={navLabel} className="absolute right-0 mt-2 flex w-56 flex-col rounded-xl border border-cocoa/10 bg-cream p-2 shadow-lg">{children}</nav>
    </details>
  );
}
