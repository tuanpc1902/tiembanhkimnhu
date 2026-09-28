'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { toggleFavouriteAction } from '@/app/[locale]/account/actions';

type Props = {
  itemId: number;
  initial: boolean;
  signedIn: boolean;
  /** Where a guest is sent to sign in (and back to this item afterwards). */
  loginHref: string;
  labels: { add: string; remove: string; login: string };
};

const cls = 'inline-flex items-center gap-2 rounded-full border border-cocoa/30 px-4 py-2 text-sm font-semibold hover:bg-butter';

function Heart({ filled }: { filled: boolean }) {
  return (
    <svg aria-hidden focusable={false} viewBox="0 0 24 24" width="18" height="18" fill={filled ? '#b5483a' : 'none'} stroke={filled ? '#b5483a' : 'currentColor'} strokeWidth="2" strokeLinejoin="round">
      <path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 2.7 5 6 5c2 0 3.4 1 4.2 2.4h.1C11.1 6 12.5 5 14.5 5c3.3 0 5.1 3.4 3.6 6.8C19.5 16.4 12 21 12 21Z" />
    </svg>
  );
}

/** The ♥ on an item page. Guests get a link to sign in; signed-in shoppers toggle it without leaving the page. */
export function FavouriteButton({ itemId, initial, signedIn, loginHref, labels }: Props) {
  const [on, setOn] = useState(initial);
  const [pending, startTransition] = useTransition();

  if (!signedIn) {
    return (
      <Link href={loginHref} className={cls}>
        <Heart filled={false} />
        {labels.login}
      </Link>
    );
  }
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const next = await toggleFavouriteAction(itemId);
          if (next !== null) setOn(next);
        })
      }
      className={cls}
    >
      <Heart filled={on} />
      {on ? labels.remove : labels.add}
    </button>
  );
}
