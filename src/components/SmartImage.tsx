/* eslint-disable @next/next/no-img-element */
export function SmartImage({ src, alt, className = '' }: { src: string | null | undefined; alt: string; className?: string }) {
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
  return <img src={src} alt={alt} loading="lazy" className={`object-cover ${className}`} />;
}
