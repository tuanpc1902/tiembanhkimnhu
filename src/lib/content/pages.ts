import { eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { pages, pageTranslations } from '@/db/schema';
import { localize } from '@/lib/i18n/localize';
import type { Locale } from '@/lib/i18n/locales';
import { normalizeTranslations, toTranslationInput, type TranslationInput } from './translations';

export const PAGE_KEYS = ['teabreak', 'wholesale', 'about'] as const;
export type PageKey = (typeof PAGE_KEYS)[number];
const FIELDS = ['title', 'body'] as const;

export const isPageKey = (v: string): v is PageKey => (PAGE_KEYS as readonly string[]).includes(v);

function rowFor(key: PageKey) {
  return getDb().select().from(pages).where(eq(pages.key, key)).get();
}

export const pageExists = (key: PageKey): boolean => !!rowFor(key);

export function getPage(locale: Locale, key: PageKey): { title: string; body: string } | undefined {
  const row = rowFor(key);
  if (!row) return undefined;
  const trans = getDb().select().from(pageTranslations).where(eq(pageTranslations.pageId, row.id)).all();
  const page = localize(trans, locale, FIELDS);
  return page.title || page.body ? page : undefined;
}

export function getPageForEdit(key: PageKey): { key: PageKey; text: TranslationInput<'title' | 'body'> } {
  const row = rowFor(key);
  const trans = row ? getDb().select().from(pageTranslations).where(eq(pageTranslations.pageId, row.id)).all() : [];
  return { key, text: toTranslationInput(trans, FIELDS) };
}

export function savePage(key: PageKey, text: TranslationInput<'title' | 'body'>): void {
  const rows = normalizeTranslations(text, FIELDS, ['title'], 'Trang');
  getDb().transaction((tx) => {
    tx.insert(pages).values({ key }).onConflictDoNothing().run();
    const id = tx.select({ id: pages.id }).from(pages).where(eq(pages.key, key)).get()!.id;
    tx.delete(pageTranslations).where(eq(pageTranslations.pageId, id)).run();
    tx.insert(pageTranslations).values(rows.map((r) => ({ pageId: id, locale: r.locale, title: r.title, body: r.body }))).run();
  });
}
