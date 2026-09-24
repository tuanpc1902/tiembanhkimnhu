import Link from 'next/link';
import { pageItems } from '@/lib/pagination';

type Props = {
  current: number;
  pages: number;
  hrefFor: (page: number) => string;
  labels: { prev: string; next: string; page: string };
  className?: string;
};

const cell = 'inline-flex min-w-9 items-center justify-center rounded-full border border-cocoa/20 px-3 py-1.5 text-sm font-medium';

/** Numbered pager; renders nothing for a single page. */
export function Pagination({ current, pages, hrefFor, labels, className = '' }: Props) {
  if (pages <= 1) return null;
  return (
    <nav aria-label={labels.page} className={`flex flex-wrap items-center justify-center gap-2 ${className}`}>
      {current > 1 && (
        <Link href={hrefFor(current - 1)} rel="prev" className={`${cell} hover:bg-butter`}>
          {labels.prev}
        </Link>
      )}
      {pageItems(current, pages).map((item, i) =>
        item === 'gap' ? (
          <span key={`gap-${i}`} aria-hidden className="px-1 text-cocoa/50">
            …
          </span>
        ) : item === current ? (
          <span key={item} aria-current="page" className={`${cell} border-cocoa bg-cocoa text-cream`}>
            {item}
          </span>
        ) : (
          <Link key={item} href={hrefFor(item)} className={`${cell} hover:bg-butter`}>
            {item}
          </Link>
        ),
      )}
      {current < pages && (
        <Link href={hrefFor(current + 1)} rel="next" className={`${cell} hover:bg-butter`}>
          {labels.next}
        </Link>
      )}
    </nav>
  );
}
