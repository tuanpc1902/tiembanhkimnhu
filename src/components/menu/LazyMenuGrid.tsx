'use client';

import { useState, type ReactNode } from 'react';

const PAGE_SIZE = 20;

/**
 * Renders items a page at a time instead of all at once: a category can hold well over a hundred, and sending every
 * card (and asking the browser to lay out every one) up front is wasted work on a slow phone. `cards` are already
 * rendered `<MenuCard>` elements from the server (this stays a plain data-shuffling client component precisely so it
 * never needs to import MenuCard itself, which pulls in server-only code such as the database client). The first
 * page is in the initial HTML like before; "load more" only reveals cards already sent down, nothing is fetched.
 *
 * Deliberately click-only, not auto-loading on scroll: an earlier version also watched the button with an
 * IntersectionObserver, but that raced with a manual click on the same button (the observer could reveal the next
 * page — moving or removing the button — while a click was still in flight), which is both a confusing double
 * trigger for a real visitor and a source of flaky clicks in tests. A plain button is simpler and just as fast to
 * reach with one tap or Enter key.
 * `loadMoreLabel` has a `{remaining}` placeholder the caller writes in its own language, e.g. "Xem thêm ({remaining} món)".
 */
export function LazyMenuGrid({ cards, loadMoreLabel }: { cards: ReactNode[]; loadMoreLabel: string }) {
  const [shown, setShown] = useState(Math.min(PAGE_SIZE, cards.length));
  const remaining = cards.length - shown;
  return (
    <>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{cards.slice(0, shown)}</div>
      {remaining > 0 && (
        <button
          type="button"
          onClick={() => setShown((n) => Math.min(n + PAGE_SIZE, cards.length))}
          className="mx-auto mt-6 block rounded-full border border-cocoa/30 px-6 py-2.5 text-sm font-semibold hover:bg-butter"
        >
          {loadMoreLabel.replace('{remaining}', String(remaining))}
        </button>
      )}
    </>
  );
}
