import { describe, it, expect, vi, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { saveCategory } from '@/lib/content/categories';
import { listMenuItems, listMenuNeedingEnglish, saveMenuItem } from '@/lib/content/menu';

vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('@/lib/auth/guard', () => ({ requireAdmin: async () => ({ userId: 1, email: 'a@b.c' }) }));

import { saveMenuEnglishAction } from '@/app/admin/(panel)/translate/actions';

const form = (entries: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) f.set(k, v);
  return f;
};

let itemId: number;

beforeEach(() => {
  resetDbForTests();
  const categoryId = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: { vi: { name: 'Bánh' }, en: { name: '' } } });
  itemId = saveMenuItem({
    categoryId, price: 1000, image: null, isAvailable: true, isFeatured: false,
    text: { vi: { name: 'Tiramisu', description: 'Ngon' }, en: { name: '', description: '' } },
  });
});

describe('saveMenuEnglishAction', () => {
  it('saves the English name and description for one item', async () => {
    const r = await saveMenuEnglishAction(undefined, form({ id: String(itemId), name_en: 'Tiramisu cake', description_en: 'Tasty' }));
    expect(r).toMatchObject({ ok: true });
    expect(listMenuNeedingEnglish()).toHaveLength(0);
    expect(listMenuItems('en')[0]).toMatchObject({ name: 'Tiramisu cake', description: 'Tasty' });
    expect(listMenuItems('vi')[0]).toMatchObject({ name: 'Tiramisu', description: 'Ngon' });
  });

  it('returns Vietnamese errors for a missing or unknown item', async () => {
    expect(await saveMenuEnglishAction(undefined, form({ name_en: 'x' }))).toHaveProperty('error');
    expect(await saveMenuEnglishAction(undefined, form({ id: '9999', name_en: 'x' }))).toHaveProperty('error');
  });
});
