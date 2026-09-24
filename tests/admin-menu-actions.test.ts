import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'node:fs';
import sharp from 'sharp';
import { resetDbForTests } from '@/db/client';
import { getConfig } from '@/lib/config';
import { saveCategory, listCategoryTree } from '@/lib/content/categories';
import { getMenuItemForEdit, listMenuItems } from '@/lib/content/menu';

vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));
vi.mock('@/lib/auth/guard', () => ({ requireAdmin: async () => ({ userId: 1, email: 'a@b.c' }) }));

import { saveMenuItemAction, deleteMenuItemAction, reorderMenuAction, bulkMenuAction } from '@/app/admin/(panel)/menu/actions';
import { saveCategoryAction, deleteCategoryAction } from '@/app/admin/(panel)/categories/actions';

let categoryId: number;
let png: Uint8Array<ArrayBuffer>;

const uploadedFiles = (): string[] => {
  const dir = getConfig().uploadsDir;
  return fs.existsSync(dir) ? (fs.readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.endsWith('.webp')) : [];
};

function form(entries: Record<string, string | File>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) f.set(k, v);
  return f;
}

beforeEach(async () => {
  resetDbForTests();
  fs.rmSync(getConfig().uploadsDir, { recursive: true, force: true });
  categoryId = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: { vi: { name: 'Bánh' }, en: { name: '' } } });
  png = new Uint8Array(await sharp({ create: { width: 20, height: 20, channels: 3, background: '#c68b4b' } }).png().toBuffer());
});

const base = () => ({
  categoryId: String(categoryId),
  price: '135.000',
  isAvailable: 'on',
  name_vi: 'Tiramisu',
  name_en: '',
  description_vi: 'Ngon',
  description_en: '',
});

describe('menu actions', () => {
  it('creates an item with a photo and redirects to the list', async () => {
    await expect(saveMenuItemAction(undefined, form({ ...base(), image: new File([png], 'a.png', { type: 'image/png' }) }))).rejects.toThrow('NEXT_REDIRECT:/admin/menu');
    const [item] = listMenuItems('vi');
    expect(item).toMatchObject({ name: 'Tiramisu', price: 135000, isAvailable: true });
    expect(item.image).toMatch(/\.webp$/);
    expect(uploadedFiles()).toHaveLength(1);
  });

  it('redirects back to the list with a "saved" marker so the page can confirm it', async () => {
    await expect(saveMenuItemAction(undefined, form(base()))).rejects.toThrow('NEXT_REDIRECT:/admin/menu?saved=1');
    const [item] = listMenuItems('vi');
    await expect(deleteMenuItemAction(form({ id: String(item.id) }))).rejects.toThrow('NEXT_REDIRECT:/admin/menu?saved=deleted');
  });

  it('returns a Vietnamese error and writes no file when validation fails after upload', async () => {
    const r = await saveMenuItemAction(undefined, form({ ...base(), price: 'abc', image: new File([png], 'a.png') }));
    expect(r).toHaveProperty('error');
    expect(listMenuItems('vi', { includeUnavailable: true })).toHaveLength(0);
    expect(uploadedFiles()).toHaveLength(0);
  });

  it('rejects a non-image upload and a missing category', async () => {
    const svg = new File(['<svg xmlns="http://www.w3.org/2000/svg"/>'], 'a.jpg', { type: 'image/jpeg' });
    expect(await saveMenuItemAction(undefined, form({ ...base(), image: svg }))).toHaveProperty('error');
    expect(await saveMenuItemAction(undefined, form({ ...base(), categoryId: '' }))).toHaveProperty('error');
    expect(listMenuItems('vi', { includeUnavailable: true })).toHaveLength(0);
  });

  it('replaces the photo on edit and deletes the old file; removeImage clears it', async () => {
    await expect(saveMenuItemAction(undefined, form({ ...base(), image: new File([png], 'a.png') }))).rejects.toThrow('NEXT_REDIRECT');
    const [item] = listMenuItems('vi');
    const png2 = new Uint8Array(await sharp({ create: { width: 30, height: 30, channels: 3, background: '#4a2f22' } }).png().toBuffer());
    await expect(saveMenuItemAction(undefined, form({ ...base(), id: String(item.id), image: new File([png2], 'b.png') }))).rejects.toThrow('NEXT_REDIRECT');
    expect(uploadedFiles()).toHaveLength(1);
    expect(getMenuItemForEdit(item.id)!.image).not.toBe(item.image);
    await expect(saveMenuItemAction(undefined, form({ ...base(), id: String(item.id), removeImage: 'on' }))).rejects.toThrow('NEXT_REDIRECT');
    expect(getMenuItemForEdit(item.id)!.image).toBeNull();
    expect(uploadedFiles()).toHaveLength(0);
  });

  it('keeps the existing photo when no new file is chosen', async () => {
    await expect(saveMenuItemAction(undefined, form({ ...base(), image: new File([png], 'a.png') }))).rejects.toThrow('NEXT_REDIRECT');
    const [item] = listMenuItems('vi');
    await expect(saveMenuItemAction(undefined, form({ ...base(), id: String(item.id), name_vi: 'Tiramisu 2' }))).rejects.toThrow('NEXT_REDIRECT');
    expect(getMenuItemForEdit(item.id)!.image).toBe(item.image);
  });

  it('does not delete the saved photo when re-selecting the same photo fails validation', async () => {
    await expect(saveMenuItemAction(undefined, form({ ...base(), image: new File([png], 'a.png') }))).rejects.toThrow('NEXT_REDIRECT');
    const [item] = listMenuItems('vi');
    const r = await saveMenuItemAction(undefined, form({ ...base(), id: String(item.id), price: 'abc', image: new File([png], 'a.png') }));
    expect(r).toHaveProperty('error');
    expect(getMenuItemForEdit(item.id)!.image).toBe(item.image);
    expect(uploadedFiles()).toHaveLength(1);
  });

  it('deletes an item and its photo', async () => {
    await expect(saveMenuItemAction(undefined, form({ ...base(), image: new File([png], 'a.png') }))).rejects.toThrow('NEXT_REDIRECT');
    const [item] = listMenuItems('vi');
    await expect(deleteMenuItemAction(form({ id: String(item.id) }))).rejects.toThrow('NEXT_REDIRECT:/admin/menu');
    expect(getMenuItemForEdit(item.id)).toBeUndefined();
    expect(uploadedFiles()).toHaveLength(0);
  });

  it('reorder rejects malformed id lists', async () => {
    await expect(reorderMenuAction('nope' as unknown as number[])).rejects.toThrow();
    await expect(reorderMenuAction([1, -2])).rejects.toThrow();
  });
});

describe('bulk menu action', () => {
  const two = async () => {
    await expect(saveMenuItemAction(undefined, form(base()))).rejects.toThrow('NEXT_REDIRECT');
    await expect(saveMenuItemAction(undefined, form({ ...base(), name_vi: 'Món hai' }))).rejects.toThrow('NEXT_REDIRECT');
    return listMenuItems('vi', { includeUnavailable: true });
  };
  const bulk = (entries: Record<string, string>, ids: number[]) => {
    const f = form(entries);
    ids.forEach((id) => f.append('ids', String(id)));
    return bulkMenuAction(undefined, f);
  };

  it('moves the selected items to another category', async () => {
    const [x, y] = await two();
    const other = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: { vi: { name: 'Khác' }, en: { name: '' } } });
    const r = await bulk({ op: 'move', categoryId: String(other) }, [x.id, y.id]);
    expect(r).toMatchObject({ ok: true });
    expect(r?.message).toContain('2');
    expect(listMenuItems('vi', { categoryId: other })).toHaveLength(2);
  });

  it('hides, shows and features the selected items', async () => {
    const [x, y] = await two();
    await bulk({ op: 'unavailable' }, [x.id]);
    expect(listMenuItems('vi').map((i) => i.id)).toEqual([y.id]);
    await bulk({ op: 'available' }, [x.id]);
    await bulk({ op: 'featured' }, [y.id]);
    expect(listMenuItems('vi', { featuredOnly: true }).map((i) => i.id)).toEqual([y.id]);
    await bulk({ op: 'unfeatured' }, [y.id]);
    expect(listMenuItems('vi', { featuredOnly: true })).toEqual([]);
  });

  it('returns Vietnamese errors for no selection, an unknown operation or a missing category', async () => {
    const [x] = await two();
    expect(await bulk({ op: 'featured' }, [])).toHaveProperty('error');
    expect(await bulk({ op: 'explode' }, [x.id])).toHaveProperty('error');
    expect(await bulk({ op: 'move', categoryId: '' }, [x.id])).toHaveProperty('error');
    expect(await bulk({ op: 'move', categoryId: '9999' }, [x.id])).toHaveProperty('error');
  });
});

describe('category actions', () => {
  it('creates a category and redirects; missing Vietnamese name returns an error', async () => {
    await expect(saveCategoryAction(undefined, form({ name_vi: 'Bento', name_en: '', parentId: String(categoryId), isActive: 'on' }))).rejects.toThrow('NEXT_REDIRECT:/admin/categories');
    expect(listCategoryTree('vi')[0].children.map((c) => c.name)).toEqual(['Bento']);
    expect(await saveCategoryAction(undefined, form({ name_vi: ' ', name_en: 'X', parentId: '' }))).toHaveProperty('error');
  });

  it('refuses to delete a category in use with a redirect back carrying the reason', async () => {
    await expect(saveMenuItemAction(undefined, form(base()))).rejects.toThrow('NEXT_REDIRECT');
    // an error code, not free text: the page maps it to a message, so a crafted link cannot show arbitrary text
    await expect(deleteCategoryAction(form({ id: String(categoryId) }))).rejects.toThrow('NEXT_REDIRECT:/admin/categories?error=category-has-items');
    expect(listCategoryTree('vi')).toHaveLength(1);
  });
});

describe('menu extra photos', () => {
  const solid = async (color: string, size: number) =>
    new Uint8Array(await sharp({ create: { width: size, height: size, channels: 3, background: color } }).png().toBuffer());
  const withExtras = (entries: Record<string, string | File>, files: File[], remove: string[] = []): FormData => {
    const f = form(entries);
    for (const file of files) f.append('extraFiles', file);
    for (const r of remove) f.append('removeExtra', r);
    return f;
  };

  it('saves several extra photos and keeps them when the item is edited without new files', async () => {
    const [a, b] = [await solid('#111111', 21), await solid('#222222', 22)];
    await expect(saveMenuItemAction(undefined, withExtras(base(), [new File([a], 'a.png'), new File([b], 'b.png')]))).rejects.toThrow('NEXT_REDIRECT');
    const [item] = listMenuItems('vi');
    expect(getMenuItemForEdit(item.id)!.extraImages).toHaveLength(2);
    await expect(saveMenuItemAction(undefined, form({ ...base(), id: String(item.id), name_vi: 'Đổi tên' }))).rejects.toThrow('NEXT_REDIRECT');
    expect(getMenuItemForEdit(item.id)!.extraImages).toHaveLength(2);
    expect(uploadedFiles()).toHaveLength(2);
  });

  it('appends new photos, removes ticked ones and deletes their files', async () => {
    const [a, b, c] = [await solid('#111111', 21), await solid('#222222', 22), await solid('#333333', 23)];
    await expect(saveMenuItemAction(undefined, withExtras(base(), [new File([a], 'a.png'), new File([b], 'b.png')]))).rejects.toThrow('NEXT_REDIRECT');
    const [item] = listMenuItems('vi');
    const [first, second] = getMenuItemForEdit(item.id)!.extraImages;
    await expect(saveMenuItemAction(undefined, withExtras({ ...base(), id: String(item.id) }, [new File([c], 'c.png')], [first]))).rejects.toThrow('NEXT_REDIRECT');
    const after = getMenuItemForEdit(item.id)!.extraImages;
    expect(after).toHaveLength(2);
    expect(after[0]).toBe(second);
    expect(after).not.toContain(first);
    expect(uploadedFiles()).toHaveLength(2);
  });

  it('ignores a removeExtra value that is not one of this item\'s photos', async () => {
    const a = await solid('#111111', 21);
    await expect(saveMenuItemAction(undefined, withExtras(base(), [new File([a], 'a.png')]))).rejects.toThrow('NEXT_REDIRECT');
    const [item] = listMenuItems('vi');
    await expect(saveMenuItemAction(undefined, withExtras({ ...base(), id: String(item.id) }, [], ['../../etc/passwd', '2026/01/ffffffffffffffff.webp']))).rejects.toThrow('NEXT_REDIRECT');
    expect(getMenuItemForEdit(item.id)!.extraImages).toHaveLength(1);
  });

  it('writes no files when validation fails after extra photos were uploaded', async () => {
    const a = await solid('#111111', 21);
    const r = await saveMenuItemAction(undefined, withExtras({ ...base(), price: 'abc' }, [new File([a], 'a.png')]));
    expect(r).toHaveProperty('error');
    expect(uploadedFiles()).toHaveLength(0);
  });

  it('refuses more photos than the limit and does not leave files behind', async () => {
    const files: File[] = [];
    for (let i = 0; i < 13; i++) files.push(new File([await solid(`#${(i + 1).toString(16).padStart(2, '0')}3355`, 20 + i)], `p${i}.png`));
    const r = await saveMenuItemAction(undefined, withExtras(base(), files));
    expect(r).toHaveProperty('error');
    expect(listMenuItems('vi', { includeUnavailable: true })).toHaveLength(0);
    expect(uploadedFiles()).toHaveLength(0);
  });

  it('deleting the item removes its main and extra photo files', async () => {
    const [m, a] = [await solid('#444444', 24), await solid('#555555', 25)];
    await expect(saveMenuItemAction(undefined, withExtras({ ...base(), image: new File([m], 'm.png') }, [new File([a], 'a.png')]))).rejects.toThrow('NEXT_REDIRECT');
    expect(uploadedFiles()).toHaveLength(2);
    const [item] = listMenuItems('vi');
    await expect(deleteMenuItemAction(form({ id: String(item.id) }))).rejects.toThrow('NEXT_REDIRECT');
    expect(uploadedFiles()).toHaveLength(0);
  });
});

describe('bulk delete action', () => {
  it('deletes the chosen items and their photo files but keeps a photo another item still uses', async () => {
    const solid = async (color: string, size: number): Promise<Uint8Array<ArrayBuffer>> => new Uint8Array(await sharp({ create: { width: size, height: size, channels: 3, background: color } }).png().toBuffer());
    const [p1, p2] = [await solid('#101010', 31), await solid('#202020', 32)];
    const mk = async (name: string, files: Uint8Array<ArrayBuffer>[]) => {
      const f = form({ ...base(), name_vi: name, image: new File([files[0]], 'a.png') });
      if (files[1]) f.append('extraFiles', new File([files[1]], 'b.png'));
      await expect(saveMenuItemAction(undefined, f)).rejects.toThrow('NEXT_REDIRECT');
    };
    await mk('Một', [p1, p2]);
    await mk('Hai', [p1]); // shares p1 with "Một"
    await mk('Ba', [await solid('#303030', 33)]);
    expect(uploadedFiles()).toHaveLength(3);
    const items = listMenuItems('vi', { includeUnavailable: true });
    const ids = (names: string[]) => items.filter((i) => names.includes(i.name)).map((i) => i.id);

    const f = form({ op: 'delete' });
    for (const id of ids(['Một'])) f.append('ids', String(id));
    expect(await bulkMenuAction(undefined, f)).toMatchObject({ ok: true, message: expect.stringContaining('1') });
    expect(listMenuItems('vi', { includeUnavailable: true }).map((i) => i.name)).toEqual(['Hai', 'Ba']);
    expect(uploadedFiles()).toHaveLength(2); // p2 was only "Một"'s extra: gone; p1 is still "Hai"'s photo

    const g = form({ op: 'delete' });
    for (const id of ids(['Hai', 'Ba'])) g.append('ids', String(id));
    await bulkMenuAction(undefined, g);
    expect(listMenuItems('vi', { includeUnavailable: true })).toHaveLength(0);
    expect(uploadedFiles()).toHaveLength(0);
  });

  it('asks for a selection', async () => {
    expect(await bulkMenuAction(undefined, form({ op: 'delete' }))).toHaveProperty('error');
  });
});
