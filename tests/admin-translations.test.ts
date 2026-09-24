import { describe, it, expect, vi, beforeEach } from 'vitest';
import { resetDbForTests, getDb } from '@/db/client';
import { uiStrings } from '@/db/schema';
import { invalidateStringsCache, t } from '@/lib/i18n/ui-strings';

vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('@/lib/auth/guard', () => ({ requireAdmin: async () => ({ userId: 1, email: 'a@b.c' }) }));

import { saveTranslationsAction } from '@/app/admin/(panel)/translations/actions';

const fd = (entries: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) f.set(k, v);
  return f;
};

beforeEach(() => {
  resetDbForTests();
  invalidateStringsCache();
});

describe('saveTranslationsAction', () => {
  it('saves edited rows and shows them immediately', async () => {
    const r = await saveTranslationsAction(undefined, fd({ 'vi:nav.menu': 'Bánh của tiệm', 'en:nav.menu': 'Our cakes' }));
    expect(r).toMatchObject({ ok: true });
    expect(t('vi', 'nav.menu')).toBe('Bánh của tiệm');
    expect(t('en', 'nav.menu')).toBe('Our cakes');
  });

  it('does not store values that equal the code default', async () => {
    await saveTranslationsAction(undefined, fd({ 'vi:nav.menu': 'Thực đơn', 'en:nav.menu': 'Menu' }));
    expect(getDb().select().from(uiStrings).all()).toHaveLength(0);
  });

  it('adds a new key with a Vietnamese value', async () => {
    const r = await saveTranslationsAction(undefined, fd({ newKey: 'promo.title', newVi: 'Khuyến mãi', newEn: 'Promotion' }));
    expect(r).toMatchObject({ ok: true });
    expect(t('en', 'promo.title')).toBe('Promotion');
  });

  it('rejects malformed keys and new keys without Vietnamese text', async () => {
    expect(await saveTranslationsAction(undefined, fd({ newKey: 'Bad Key!', newVi: 'x' }))).toHaveProperty('error');
    expect(await saveTranslationsAction(undefined, fd({ newKey: 'promo.title', newVi: '' }))).toHaveProperty('error');
  });
});
