'use client';

import Link from 'next/link';
import { basketCount } from '@/lib/basket';
import { useBasket } from './useBasket';

/** Header link to the basket with the number of pieces in it. */
export function BasketLink({ href, label }: { href: string; label: string }) {
  const { lines } = useBasket();
  const count = basketCount(lines);
  return (
    <Link href={href} aria-label={count ? `${label} (${count})` : label} className="relative whitespace-nowrap rounded-full px-2 py-1.5 text-sm font-medium hover:bg-butter sm:px-3">
      <span aria-hidden>🛒</span>
      <span className="hidden 2xl:inline"> {label}</span>
      {count > 0 && (
        <span className="ml-1 inline-flex min-w-5 items-center justify-center rounded-full bg-caramel-dark px-1.5 text-xs font-bold text-white">{count}</span>
      )}
    </Link>
  );
}
