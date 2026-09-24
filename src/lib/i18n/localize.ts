import { DEFAULT_LOCALE, type Locale } from './locales';

type Row<F extends string> = { locale: string } & { [K in F]: string | null };

export function localize<F extends string>(rows: Row<F>[], locale: Locale, fields: readonly F[]): Record<F, string> {
  const primary = rows.find((r) => r.locale === locale);
  const fallback = rows.find((r) => r.locale === DEFAULT_LOCALE);
  const out = {} as Record<F, string>;
  for (const f of fields) {
    const v = primary?.[f];
    out[f] = v && v.trim() !== '' ? v : (fallback?.[f] ?? '');
  }
  return out;
}
