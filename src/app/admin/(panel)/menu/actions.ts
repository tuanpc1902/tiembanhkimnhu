'use server';

import { redirect } from 'next/navigation';
import { guarded, revalidateSite, type ActionState } from '@/lib/admin/action-helpers';
import { bool, fileBytes, money, optionalInt, parseIds, str, translations } from '@/lib/admin/form';
import { requireAdmin } from '@/lib/auth/guard';
import { ValidationError } from '@/lib/content/translations';
import { bulkUpdateMenuItems, deleteMenuItem, getMenuItemForEdit, reorderMenuItems, saveMenuItem, type BulkPatch } from '@/lib/content/menu';
import { saveImage } from '@/lib/uploads/process';
import { releaseImage } from '@/lib/uploads/release';

export async function saveMenuItemAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  return guarded(async () => {
    const id = optionalInt(fd, 'id') ?? undefined;
    const categoryId = optionalInt(fd, 'categoryId');
    if (categoryId === null) throw new ValidationError('Hãy chọn danh mục.');

    const existingImage = id !== undefined ? (getMenuItemForEdit(id)?.image ?? null) : null;
    let image = fd.get('removeImage') === 'on' ? null : existingImage;
    let newImage: string | null = null;
    const upload = await fileBytes(fd, 'image');
    if (upload) {
      newImage = await saveImage(upload);
      image = newImage;
    }

    try {
      saveMenuItem({
        id,
        categoryId,
        price: money(fd, 'price'),
        image,
        isAvailable: bool(fd, 'isAvailable'),
        isFeatured: bool(fd, 'isFeatured'),
        text: translations(fd, ['name', 'description'] as const),
      });
    } catch (e) {
      await releaseImage(newImage);
      throw e;
    }
    if (existingImage && existingImage !== image) await releaseImage(existingImage);
    revalidateSite();
    redirect('/admin/menu?saved=1');
  });
}

export async function deleteMenuItemAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = optionalInt(fd, 'id');
  if (id !== null) await releaseImage(deleteMenuItem(id));
  revalidateSite();
  redirect('/admin/menu?saved=deleted');
}

export async function reorderMenuAction(ids: number[]): Promise<void> {
  await requireAdmin();
  reorderMenuItems(parseIds(ids));
  revalidateSite();
}

export async function bulkMenuAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  return guarded(async () => {
    const ids = fd.getAll('ids').map(Number).filter((n) => Number.isInteger(n) && n > 0);
    const op = str(fd, 'op');
    let patch: BulkPatch;
    if (op === 'move') {
      const categoryId = optionalInt(fd, 'categoryId');
      if (categoryId === null) throw new ValidationError('Hãy chọn danh mục đích.');
      patch = { categoryId };
    } else if (op === 'available' || op === 'unavailable') patch = { isAvailable: op === 'available' };
    else if (op === 'featured' || op === 'unfeatured') patch = { isFeatured: op === 'featured' };
    else throw new ValidationError('Thao tác không hợp lệ.');
    const count = bulkUpdateMenuItems(ids, patch);
    revalidateSite();
    return { ok: true, message: `Đã cập nhật ${count} món.` };
  });
}
