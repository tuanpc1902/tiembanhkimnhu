'use client';

import { useRouter } from 'next/navigation';
import { useBasket } from '@/components/basket/useBasket';
import type { BasketLine } from '@/lib/basket';

/** Puts the items of an earlier order (with today's names and prices) back into the basket and opens it. */
export function ReorderButton({ lines, href, label }: { lines: BasketLine[]; href: string; label: string }) {
  const { addMany } = useBasket();
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => {
        addMany(lines);
        router.push(href);
      }}
      className="rounded-full border border-cocoa/30 px-5 py-2 text-sm font-semibold hover:bg-butter"
    >
      {label}
    </button>
  );
}
