import { describe, it, expect, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { t, invalidateStringsCache, listStringRows, saveStringRows } from '@/lib/i18n/ui-strings';

describe('ui strings', () => {
  beforeEach(() => {
    resetDbForTests();
    invalidateStringsCache();
  });

  it('serves code defaults in both languages', () => {
    expect(t('vi', 'nav.menu')).toBe('Thực đơn');
    expect(t('en', 'nav.menu')).toBe('Menu');
  });

  it('returns the key itself for unknown keys', () => {
    expect(t('vi', 'no.such.key')).toBe('no.such.key');
  });

  it('applies admin overrides immediately after saving', () => {
    expect(t('vi', 'nav.menu')).toBe('Thực đơn');
    saveStringRows([{ key: 'nav.menu', vi: 'Bánh của tiệm', en: '' }]);
    expect(t('vi', 'nav.menu')).toBe('Bánh của tiệm');
    expect(t('en', 'nav.menu')).toBe('Menu');
  });

  it('clearing an override restores the default', () => {
    saveStringRows([{ key: 'nav.menu', vi: 'X', en: 'Y' }]);
    saveStringRows([{ key: 'nav.menu', vi: '', en: '' }]);
    expect(t('vi', 'nav.menu')).toBe('Thực đơn');
    expect(t('en', 'nav.menu')).toBe('Menu');
  });

  it('supports custom keys and falls back to Vietnamese when English is missing', () => {
    saveStringRows([{ key: 'promo.title', vi: 'Khuyến mãi', en: '' }]);
    expect(t('en', 'promo.title')).toBe('Khuyến mãi');
    const row = listStringRows().find((r) => r.key === 'promo.title');
    expect(row).toMatchObject({ vi: 'Khuyến mãi', en: '', enMissing: true });
  });

  it('stores nothing for values identical to the code default', async () => {
    const { getDb } = await import('@/db/client');
    const { uiStrings } = await import('@/db/schema');
    saveStringRows([{ key: 'nav.menu', vi: 'Thực đơn', en: 'Menu' }]);
    expect(getDb().select().from(uiStrings).all()).toHaveLength(0);
  });

  it('lists all default keys', () => {
    const rows = listStringRows();
    expect(rows.find((r) => r.key === 'nav.home')).toMatchObject({ vi: 'Trang chủ', en: 'Home', enMissing: false });
  });
});
