'use server';

import { redirect } from 'next/navigation';
import { guarded, revalidateSite, type ActionState } from '@/lib/admin/action-helpers';
import { bool, fileBytes, filesBytes, money, optionalInt, parseIds, str, translations } from '@/lib/admin/form';
import { requireAdmin } from '@/lib/auth/guard';
import { ValidationError } from '@/lib/content/translations';
import { bulkDeleteMenuItems, bulkUpdateMenuItems, deleteMenuItem, getMenuItemForEdit, reorderMenuItems, saveMenuItem, type BulkPatch } from '@/lib/content/menu';
import { MAX_EXTRA_IMAGES } from '@/lib/limits';
import { saveImage } from '@/lib/uploads/process';
import { releaseImage } from '@/lib/uploads/release';
import { assertValidImage } from '@/lib/uploads/validate';

export async function saveMenuItemAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  return guarded(async () => {
    const id = optionalInt(fd, 'id') ?? undefined;
    const categoryId = optionalInt(fd, 'categoryId');
    if (categoryId === null) throw new ValidationError('Hãy chọn danh mục.');

    const existing = id !== undefined ? getMenuItemForEdit(id) : undefined;
    const existingImage = existing?.image ?? null;
    const existingExtras = existing?.extraImages ?? [];
    let image = fd.get('removeImage') === 'on' ? null : existingImage;
    let newImage: string | null = null;
    const upload = await fileBytes(fd, 'image');
    if (upload) {
      newImage = await saveImage(upload);
      image = newImage;
    }

    // Extra photos: keep the saved ones except those ticked for removal, then append the new uploads.
    const removed = new Set(fd.getAll('removeExtra').filter((v): v is string => typeof v === 'string'));
    const kept = existingExtras.filter((p) => !removed.has(p));
    const extraUploads = await filesBytes(fd, 'extraFiles');
    const newExtras: string[] = [];
    try {
      if (kept.length + extraUploads.length > MAX_EXTRA_IMAGES) {
        throw new ValidationError(`Tối đa ${MAX_EXTRA_IMAGES} ảnh phụ cho mỗi món (hiện có ${kept.length}).`);
      }
      extraUploads.forEach((b) => assertValidImage(b));
      for (const bytes of extraUploads) newExtras.push(await saveImage(bytes));
    } catch (e) {
      await releaseImage(newImage);
      for (const rel of newExtras) await releaseImage(rel);
      throw e;
    }
    const extraImages = [...kept, ...newExtras];

    try {
      saveMenuItem({
        id,
        categoryId,
        price: money(fd, 'price'),
        image,
        extraImages,
        isAvailable: bool(fd, 'isAvailable'),
        isFeatured: bool(fd, 'isFeatured'),
        text: translations(fd, ['name', 'description'] as const),
      });
    } catch (e) {
      await releaseImage(newImage);
      for (const rel of newExtras) await releaseImage(rel);
      throw e;
    }
    if (existingImage && existingImage !== image) await releaseImage(existingImage);
    for (const rel of existingExtras) if (!extraImages.includes(rel)) await releaseImage(rel);
    revalidateSite();
    redirect('/admin/menu?saved=1');
  });
}

export async function deleteMenuItemAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = optionalInt(fd, 'id');
  if (id !== null) {
    const extras = getMenuItemForEdit(id)?.extraImages ?? [];
    await releaseImage(deleteMenuItem(id));
    for (const rel of extras) await releaseImage(rel);
  }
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
    if (op === 'delete') {
      const { count, images } = bulkDeleteMenuItems(ids);
      for (const rel of images) await releaseImage(rel); // a photo another item still uses is kept
      revalidateSite();
      return { ok: true, message: `Đã xoá ${count} món.` };
    }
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
