import type { ReactNode } from 'react';

/**
 * Slim strip above the header. Left: social logos. Middle: the owner's announcement (empty until they write one).
 * Right: the language toggle. The strip always renders because the icons and the toggle live in it.
 * On phones the icons and the toggle share the first row and the announcement wraps underneath, full width;
 * from `sm` up everything sits on one row with the text centred.
 */
export function TopBar({ text, start, end }: { text: string; start?: ReactNode; end?: ReactNode }) {
  const message = text.trim();
  return (
    // Fixed dark brown regardless of theme (see globals.css): bg-cocoa/text-cream would flip with dark mode.
    <div data-testid="top-bar" className="bg-espresso text-[#fbf5ea]">
      <div className="mx-auto grid max-w-6xl grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 px-4 py-1.5 sm:grid-cols-[1fr_auto_1fr] min-[1440px]:max-w-7xl">
        <div className="col-start-1 row-start-1 justify-self-start">{start}</div>
        {message && (
          <p className="col-span-2 row-start-2 min-w-0 text-center text-xs leading-snug sm:col-span-1 sm:col-start-2 sm:row-start-1">{message}</p>
        )}
        <div className="col-start-2 row-start-1 justify-self-end sm:col-start-3">{end}</div>
      </div>
    </div>
  );
}
