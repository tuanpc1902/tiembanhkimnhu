'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

const PAGE_SIZE = 20;

/**
 * Renders items a page at a time instead of all at once: a category can hold well over a hundred, and sending every
 * card (and asking the browser to lay out every one) up front is wasted work on a slow phone. `cards` are already
 * rendered `<MenuCard>` elements from the server (this stays a plain data-shuffling client component precisely so it
 * never needs to import MenuCard itself, which pulls in server-only code such as the database client). The first
 * page is in the initial HTML like before; "load more" only reveals cards already sent down, and also fires itself
 * once the button scrolls into view, so scrolling down works the same as tapping it.
 * `loadMoreLabel` has a `{remaining}` placeholder the caller writes in its own language, e.g. "Xem thêm ({remaining} món)".
 */
export function LazyMenuGrid({ cards, loadMoreLabel }: { cards: ReactNode[]; loadMoreLabel: string }) {
  const [shown, setShown] = useState(Math.min(PAGE_SIZE, cards.length));
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const button = buttonRef.current;
    if (!button || shown >= cards.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) setShown((n) => Math.min(n + PAGE_SIZE, cards.length));
      },
      { rootMargin: '600px' }, // start loading the next page while it is still well below the screen
    );
    io.observe(button);
    return () => io.disconnect();
  }, [shown, cards.length]);

  const remaining = cards.length - shown;
  return (
    <>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{cards.slice(0, shown)}</div>
      {remaining > 0 && (
        <button
          ref={buttonRef}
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
