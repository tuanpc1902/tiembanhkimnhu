import type { Locale } from '@/lib/i18n/locales';

/** Points of a five-pointed star (for the flag of Vietnam). */
function starPoints(cx: number, cy: number, outer: number): string {
  const inner = outer * 0.382;
  return Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    return `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
  }).join(' ');
}

const VN_STAR = starPoints(15, 10.4, 6);

/**
 * Country flag as inline SVG. Emoji flags are not used: Windows shows them as the letters "VN"/"GB".
 * Decorative (the link that contains it carries the accessible name).
 */
export function Flag({ locale, className = '' }: { locale: Locale; className?: string }) {
  const common = { 'aria-hidden': true, focusable: false, className: `shrink-0 rounded-[3px] ring-1 ring-black/15 ${className}` } as const;
  if (locale === 'vi') {
    // Vietnam: red field, five-pointed yellow star
    return (
      <svg viewBox="0 0 30 20" width="22" height="15" {...common}>
        <rect width="30" height="20" fill="#da251d" />
        <polygon points={VN_STAR} fill="#ffff00" />
      </svg>
    );
  }
  // English: the flag of the United Kingdom
  return (
    <svg viewBox="0 0 60 40" width="22" height="15" preserveAspectRatio="none" {...common}>
      <clipPath id="flag-gb-frame">
        <rect width="60" height="40" />
      </clipPath>
      <clipPath id="flag-gb-diagonals">
        <path d="M30,20 h30 v20 z v20 h-30 z h-30 v-20 z v-20 h30 z" />
      </clipPath>
      <g clipPath="url(#flag-gb-frame)">
        <rect width="60" height="40" fill="#012169" />
        <path d="M0,0 L60,40 M60,0 L0,40" stroke="#fff" strokeWidth="8" />
        <path d="M0,0 L60,40 M60,0 L0,40" clipPath="url(#flag-gb-diagonals)" stroke="#c8102e" strokeWidth="5" />
        <path d="M30,0 v40 M0,20 h60" stroke="#fff" strokeWidth="13" />
        <path d="M30,0 v40 M0,20 h60" stroke="#c8102e" strokeWidth="8" />
      </g>
    </svg>
  );
}
