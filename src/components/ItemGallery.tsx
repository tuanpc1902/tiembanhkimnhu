'use client';

import { useState } from 'react';
import { imageSrcSet, imageUrl } from '@/lib/uploads/path';

/** Main photo with clickable thumbnails. Without JavaScript the first photo still shows. */
export function ItemGallery({ images, alt, photoLabel }: { images: string[]; alt: string; photoLabel: string }) {
  const [current, setCurrent] = useState(0);
  if (images.length === 0) {
    return <div role="img" aria-label={alt} className="flex aspect-[4/3] w-full items-center justify-center rounded-2xl bg-butter text-5xl">🍰</div>;
  }
  return (
    <div className="space-y-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`${imageUrl(images[current]) ?? ''}?w=960`}
        srcSet={imageSrcSet(imageUrl(images[current]))}
        sizes="(min-width: 768px) 540px, 92vw"
        alt={alt}
        fetchPriority="high"
        className="aspect-[4/3] w-full rounded-2xl object-cover shadow-sm" />
      {images.length > 1 && (
        <ul className="flex flex-wrap gap-2">
          {images.map((rel, i) => (
            <li key={rel}>
              <button
                type="button"
                aria-label={`${photoLabel} ${i + 1}`}
                aria-current={i === current}
                onClick={() => setCurrent(i)}
                className={`overflow-hidden rounded-lg border-2 ${i === current ? 'border-caramel-dark' : 'border-transparent opacity-80 hover:opacity-100'}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`${imageUrl(rel) ?? ''}?w=320`} alt="" loading="lazy" className="h-16 w-16 object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
