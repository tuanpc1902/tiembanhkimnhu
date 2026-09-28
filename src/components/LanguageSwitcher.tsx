'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { localeSwitchHref } from '@/lib/i18n/switch';
import { LOCALES, type Locale } from '@/lib/i18n/locales';
import { Flag } from './Flag';

/** Each language's own name for itself: it must stay readable to someone who cannot read the current page. */
const NAMES: Record<Locale, string> = { vi: 'Tiếng Việt', en: 'English' };

/**
 * Two-way language toggle: a sliding highlight behind the active option, each option showing only its country's flag
 * (the accessible name and tooltip carry the language name).
 * The options are real links, so a language change is a normal navigation to the same page in the other language
 * (search words and filters are kept) and works without JavaScript, for crawlers and when opened in a new tab.
 */
export function LanguageSwitcher({ locale, label }: { locale: Locale; label: string }) {
  // Made for the dark top bar: translucent track, cream highlight behind the active flag.
  const pathname = usePathname() ?? '/';
  const search = useSearchParams().toString();
  const activeIndex = LOCALES.indexOf(locale);

  return (
    <div role="group" aria-label={label} className="relative grid grid-cols-2 rounded-full border border-white/25 bg-white/10 p-0.5">
      <span
        aria-hidden
        // Fixed light cream regardless of theme: this pill lives on the always-dark top bar (bg-cream would go dark too).
        className="absolute inset-y-0.5 left-0.5 w-[calc(50%-0.125rem)] rounded-full bg-[#fbf5ea] shadow-sm transition-transform duration-200 ease-out motion-reduce:transition-none"
        style={{ transform: `translateX(${activeIndex * 100}%)` }}
      />
      {LOCALES.map((l) => {
        const active = l === locale;
        return (
          <Link
            key={l}
            href={localeSwitchHref(pathname, search, l)}
            hrefLang={l}
            lang={l}
            aria-label={NAMES[l]}
            aria-current={active ? 'true' : undefined}
            title={NAMES[l]}
            className={`relative z-10 inline-flex items-center justify-center rounded-full px-2.5 py-1.5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#fbf5ea] ${
              active ? '' : 'hover:bg-white/15'
            }`}
          >
            <Flag locale={l} />
          </Link>
        );
      })}
    </div>
  );
}
