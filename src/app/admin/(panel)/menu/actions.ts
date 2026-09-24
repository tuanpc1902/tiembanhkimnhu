'use server';

import { redirect } from 'next/navigation';
import { guarded, revalidateSite, type ActionState } from '@/lib/admin/action-helpers';
import { bool, fileBytes, money, optionalInt, parseIds, translations } from '@/lib/admin/form';
import { requireAdmin } from '@/lib/auth/guard';
import { ValidationError } from '@/lib/content/translations';
import { deleteMenuItem, getMenuItemForEdit, reorderMenuItems, saveMenuItem } from '@/lib/content/menu';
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
    redirect('/admin/menu');
  });
}

export async function deleteMenuItemAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = optionalInt(fd, 'id');
  if (id !== null) await releaseImage(deleteMenuItem(id));
  revalidateSite();
  redirect('/admin/menu');
}

export async function reorderMenuAction(ids: number[]): Promise<void> {
  await requireAdmin();
  reorderMenuItems(parseIds(ids));
  revalidateSite();
}
