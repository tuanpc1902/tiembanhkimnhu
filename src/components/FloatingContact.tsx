'use client';

import { useEffect, useState } from 'react';

type Props = {
  phoneHref: string | null;
  zalo: string;
  facebook: string;
  labels: { call: string; zalo: string; facebook: string; top: string };
};

const btn =
  'flex h-12 w-12 items-center justify-center rounded-full text-xs font-bold text-white shadow-lg transition hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2';

/** Sticky call / Zalo / Facebook buttons (as on the old site) plus a back-to-top button that appears after scrolling. */
export function FloatingContact({ phoneHref, zalo, facebook, labels }: Props) {
  const [showTop, setShowTop] = useState(false);
  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 600);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="fixed bottom-4 right-4 z-40 flex flex-col items-center gap-2 print:hidden">
      {showTop && (
        <button type="button" aria-label={labels.top} onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className={`${btn} bg-espresso`}>
          ↑
        </button>
      )}
      {facebook && (
        <a href={facebook} target="_blank" rel="noopener noreferrer" aria-label={labels.facebook} className={`${btn} bg-[#1877f2]`}>
          f
        </a>
      )}
      {zalo && (
        <a href={zalo} target="_blank" rel="noopener noreferrer" aria-label={labels.zalo} className={`${btn} bg-[#0068ff]`}>
          Zalo
        </a>
      )}
      {phoneHref && (
        <a href={phoneHref} aria-label={labels.call} className={`${btn} bg-caramel-dark`}>
          ☎
        </a>
      )}
    </div>
  );
}
