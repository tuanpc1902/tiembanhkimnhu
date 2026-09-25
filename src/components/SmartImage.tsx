/* eslint-disable @next/next/no-img-element */
import { imageSrcSet } from '@/lib/uploads/path';

/** `sizes` hints: how wide the picture is drawn at each screen width, so the browser downloads the smallest copy that is sharp enough. */
export const IMAGE_SIZES = {
  card: '(min-width: 1024px) 272px, (min-width: 640px) 45vw, 92vw',
  tile: '(min-width: 1024px) 272px, (min-width: 768px) 30vw, 45vw',
  post: '(min-width: 1024px) 368px, (min-width: 768px) 45vw, 92vw',
  hero: '(min-width: 768px) 560px, 92vw',
  cover: '(min-width: 768px) 736px, 92vw',
  thumb: '128px',
} as const;

type Props = {
  src: string | null | undefined;
  alt: string;
  className?: string;
  /** Which `IMAGE_SIZES` entry describes how big the picture is drawn. */
  sizes?: keyof typeof IMAGE_SIZES;
  /** The main picture at the top of a page: load it right away instead of lazily (it is what the page is measured on). */
  priority?: boolean;
};

export function SmartImage({ src, alt, className = '', sizes = 'card', priority = false }: Props) {
  if (!src) {
    return (
      <div aria-hidden className={`flex items-center justify-center bg-butter text-caramel-dark ${className}`}>
        <svg viewBox="0 0 64 64" className="h-1/3 w-1/3 max-w-16" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10 34h44v16a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4V34Z" />
          <path d="M10 34c0-6 5-10 11-10h22c6 0 11 4 11 10" />
          <path d="M32 24v-8M32 16c-2-3 0-6 0-6s2 3 0 6Z" />
        </svg>
      </div>
    );
  }
  const srcSet = imageSrcSet(src);
  return (
    <img
      src={srcSet ? `${src}?w=960` : src}
      srcSet={srcSet}
      sizes={srcSet ? IMAGE_SIZES[sizes] : undefined}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      {...(priority ? { fetchPriority: 'high' as const } : {})}
      className={`object-cover ${className}`}
    />
  );
}
