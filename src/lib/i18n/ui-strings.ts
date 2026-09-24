import { and, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { uiStrings } from '@/db/schema';
import { DEFAULT_STRINGS } from './default-strings';
import { LOCALES, type Locale } from './locales';

type Overrides = Map<string, Partial<Record<Locale, string>>>;

const cache = new Map<Locale, Record<string, string>>();

export function invalidateStringsCache(): void {
  cache.clear();
}

function loadOverrides(): Overrides {
  const map: Overrides = new Map();
  for (const r of getDb().select().from(uiStrings).all()) {
    if (r.locale !== 'vi' && r.locale !== 'en') continue;
    const entry = map.get(r.key) ?? {};
    entry[r.locale] = r.value;
    map.set(r.key, entry);
  }
  return map;
}

const nonEmpty = (v: string | undefined): string | undefined => (v && v.trim() !== '' ? v : undefined);

export function getStrings(locale: Locale): Record<string, string> {
  const hit = cache.get(locale);
  if (hit) return hit;
  const overrides = loadOverrides();
  const keys = new Set([...Object.keys(DEFAULT_STRINGS), ...overrides.keys()]);
  const out: Record<string, string> = {};
  for (const key of keys) {
    const ov = overrides.get(key);
    const def = DEFAULT_STRINGS[key];
    out[key] = nonEmpty(ov?.[locale]) ?? nonEmpty(def?.[locale]) ?? nonEmpty(ov?.vi) ?? nonEmpty(def?.vi) ?? key;
  }
  cache.set(locale, out);
  return out;
}

export function t(locale: Locale, key: string): string {
  return getStrings(locale)[key] ?? key;
}

export function makeT(locale: Locale): (key: string) => string {
  const strings = getStrings(locale);
  return (key) => strings[key] ?? key;
}

export type StringRow = { key: string; vi: string; en: string; enMissing: boolean };

export function listStringRows(): StringRow[] {
  const overrides = loadOverrides();
  const keys = new Set([...Object.keys(DEFAULT_STRINGS), ...overrides.keys()]);
  return [...keys].sort().map((key) => {
    const ov = overrides.get(key);
    const def = DEFAULT_STRINGS[key];
    const vi = nonEmpty(ov?.vi) ?? nonEmpty(def?.vi) ?? '';
    const en = nonEmpty(ov?.en) ?? nonEmpty(def?.en) ?? '';
    return { key, vi, en, enMissing: en === '' };
  });
}

export function saveStringRows(rows: Array<{ key: string; vi: string; en: string }>): void {
  getDb().transaction((tx) => {
    for (const row of rows) {
      for (const locale of LOCALES) {
        const value = row[locale].trim();
        const isDefault = value === DEFAULT_STRINGS[row.key]?.[locale];
        if (value === '' || isDefault) {
          tx.delete(uiStrings).where(and(eq(uiStrings.key, row.key), eq(uiStrings.locale, locale))).run();
        } else {
          tx.insert(uiStrings)
            .values({ key: row.key, locale, value })
            .onConflictDoUpdate({ target: [uiStrings.key, uiStrings.locale], set: { value } })
            .run();
        }
      }
    }
  });
  invalidateStringsCache();
}
