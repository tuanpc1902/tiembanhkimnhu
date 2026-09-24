import { describe, it, expect, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { seedDefaults } from '@/lib/seed';
import { listCategoryTree, findCategoryIdBySlug } from '@/lib/content/categories';
import { getPage } from '@/lib/content/pages';
import { getSettings, getSettingsForEdit, saveSettings } from '@/lib/content/settings';
import { listMenuItems } from '@/lib/content/menu';
import { attemptLogin, resetLoginLimiters } from '@/lib/auth/login';

beforeEach(() => {
  resetDbForTests();
  resetLoginLimiters();
});

describe('seedDefaults', () => {
  it('creates the category tree from the old site navigation', async () => {
    await seedDefaults();
    const tree = listCategoryTree('vi');
    expect(tree.map((c) => c.slug)).toEqual(['banh-kem', 'banh-ngot', 'banh-bao-si', 'banh-trung-thu', 'teabreak']);
    expect(tree[0].children.map((c) => c.slug)).toEqual([
      'banh-kem-cho-nu', 'banh-kem-cho-nam', 'banh-kem-tre-em', 'tiramisu', 'bento', 'mini', 'banh-cuoi',
    ]);
    expect(tree.find((c) => c.slug === 'banh-trung-thu')!.isSeasonal).toBe(true);
    expect(listCategoryTree('en')[0].name).toBe('Cakes');
  });

  it('creates pages and fills only missing settings', async () => {
    await seedDefaults();
    for (const key of ['teabreak', 'wholesale', 'about'] as const) expect(getPage('vi', key)).toBeDefined();
    expect(getSettings('vi').phone).toBe('0344777818');
    expect(getSettings('vi').address).toContain('30A Nguyễn Thái Học');
  });

  it('is idempotent and never overwrites admin edits', async () => {
    await seedDefaults();
    const edited = getSettingsForEdit();
    edited.plain.phone = '0900000000';
    saveSettings(edited);
    const second = await seedDefaults();
    expect(second).toEqual({ categories: 0, pages: 0, settingsFilled: 0, demoItems: 0, adminCreated: false });
    expect(getSettings('vi').phone).toBe('0900000000');
    expect(listCategoryTree('vi')).toHaveLength(5);
  });

  it('creates the admin from options so they can log in', async () => {
    const r = await seedDefaults({ admin: { email: 'owner@example.com', password: 'a-long-password-1' } });
    expect(r.adminCreated).toBe(true);
    expect((await attemptLogin({ email: 'owner@example.com', password: 'a-long-password-1', ip: '9.9.9.9' })).ok).toBe(true);
  });

  it('adds demo items only when asked, once', async () => {
    await seedDefaults();
    expect(listMenuItems('vi')).toHaveLength(0);
    const r = await seedDefaults({ demo: true });
    expect(r.demoItems).toBe(5);
    expect((await seedDefaults({ demo: true })).demoItems).toBe(0);
    const tiramisu = listMenuItems('vi').find((i) => i.name === 'Tiramisu Premium')!;
    expect(tiramisu.price).toBe(135000);
    expect(findCategoryIdBySlug('tiramisu')).toBe(tiramisu.categoryId);
  });
});
