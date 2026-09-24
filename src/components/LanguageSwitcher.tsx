'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LOCALES, type Locale } from '@/lib/i18n/locales';

const LABELS: Record<Locale, string> = { vi: 'Tiếng Việt', en: 'English' };

export function LanguageSwitcher({ locale }: { locale: Locale }) {
  const pathname = usePathname() ?? '/';
  const rest = pathname.replace(/^\/(vi|en)(?=\/|$)/, '');
  return (
    <div className="flex overflow-hidden rounded-full border border-cocoa/20 text-xs font-semibold">
      {LOCALES.map((l) => (
        <Link
          key={l}
          href={`/${l}${rest}`}
          hrefLang={l}
          aria-label={LABELS[l]}
          aria-current={l === locale ? 'true' : undefined}
          className={`px-2.5 py-1.5 sm:px-3 ${l === locale ? 'bg-cocoa text-cream' : 'hover:bg-butter'}`}
        >
          {l.toUpperCase()}
        </Link>
      ))}
    </div>
  );
}
