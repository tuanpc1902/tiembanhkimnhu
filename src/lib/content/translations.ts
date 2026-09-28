import { LOCALES, type Locale } from '@/lib/i18n/locales';

export class ValidationError extends Error {
  /** Optional stable identifier so a page can map it to its own message instead of echoing text from a URL. */
  constructor(
    message: string,
    public readonly code?: string,
  ) {
    super(message);
  }
}

export type TranslationInput<F extends string> = Record<Locale, Record<F, string>>;
export type TranslationRow<F extends string> = { locale: Locale } & Record<F, string>;

export function normalizeTranslations<F extends string>(
  input: TranslationInput<F>,
  fields: readonly F[],
  required: readonly F[],
  label: string,
): TranslationRow<F>[] {
  const rows: TranslationRow<F>[] = [];
  for (const locale of LOCALES) {
    const src = (input[locale] ?? {}) as Partial<Record<F, string>>;
    const clean = Object.fromEntries(fields.map((f) => [f, (src[f] ?? '').trim()])) as Record<F, string>;
    if (locale === 'vi') {
      for (const f of required) {
        if (!clean[f]) throw new ValidationError(`${label}: vui lòng nhập "${f}" bằng tiếng Việt.`);
      }
      rows.push({ locale, ...clean });
    } else if (fields.some((f) => clean[f])) {
      rows.push({ locale, ...clean });
    }
  }
  return rows;
}

export function toTranslationInput<F extends string>(
  rows: Array<{ locale: string } & Record<F, string | null>>,
  fields: readonly F[],
): TranslationInput<F> {
  const out = {} as TranslationInput<F>;
  for (const locale of LOCALES) {
    const row = rows.find((r) => r.locale === locale);
    out[locale] = Object.fromEntries(fields.map((f) => [f, row?.[f] ?? ''])) as Record<F, string>;
  }
  return out;
}
