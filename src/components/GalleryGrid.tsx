'use client';

/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from 'react';
import { imageSrcSet } from '@/lib/uploads/path';

type Img = { id: number; src: string; alt: string; caption: string };

export function GalleryGrid({ images, closeLabel }: { images: Img[]; closeLabel: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [active, setActive] = useState<Img | null>(null);
  return (
    <>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {images.map((img) => (
          <li key={img.id}>
            <button
              type="button"
              onClick={() => {
                setActive(img);
                ref.current?.showModal();
              }}
              className="block w-full overflow-hidden rounded-xl"
            >
              <img src={img.src.startsWith('/uploads/') ? `${img.src}?w=640` : img.src} srcSet={imageSrcSet(img.src)} sizes="(min-width: 1024px) 272px, (min-width: 640px) 30vw, 45vw" alt={img.alt} loading="lazy" decoding="async" className="aspect-square w-full object-cover transition hover:scale-105" />
            </button>
          </li>
        ))}
      </ul>
      <dialog
        ref={ref}
        onClose={() => setActive(null)}
        onClick={(e) => {
          if (e.target === ref.current) ref.current?.close();
        }}
        className="m-auto max-h-[92vh] max-w-[92vw] rounded-xl bg-cocoa p-2 backdrop:bg-black/70"
      >
        {active && (
          <figure>
            <img src={active.src} alt={active.alt} className="max-h-[78vh] max-w-full rounded-lg" />
            {active.caption && <figcaption className="p-2 text-center text-sm text-cream">{active.caption}</figcaption>}
          </figure>
        )}
        <form method="dialog" className="text-center">
          <button className="mt-2 rounded-full bg-cream px-4 py-1 text-sm text-cocoa">{closeLabel}</button>
        </form>
      </dialog>
    </>
  );
}
