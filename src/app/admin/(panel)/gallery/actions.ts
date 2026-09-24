'use server';

import { guarded, revalidateSite, type ActionState } from '@/lib/admin/action-helpers';
import { filesBytes, optionalInt, parseIds, translations } from '@/lib/admin/form';
import { requireAdmin } from '@/lib/auth/guard';
import { addGalleryImage, deleteGalleryImage, reorderGallery, saveGalleryCaption } from '@/lib/content/gallery';
import { ValidationError } from '@/lib/content/translations';
import { deleteImage, saveImage } from '@/lib/uploads/process';
import { assertValidImage } from '@/lib/uploads/validate';

export async function uploadGalleryAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  return guarded(async () => {
    const files = await filesBytes(fd, 'files');
    if (files.length === 0) throw new ValidationError('Hãy chọn ít nhất một ảnh.');
    files.forEach((f) => assertValidImage(f)); // validate the whole batch before writing anything
    for (const bytes of files) addGalleryImage(await saveImage(bytes));
    revalidateSite();
    return { ok: true, message: `Đã thêm ${files.length} ảnh.` };
  });
}

export async function saveCaptionAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  return guarded(async () => {
    const id = optionalInt(fd, 'id');
    if (id === null) throw new ValidationError('Ảnh không hợp lệ.');
    saveGalleryCaption(id, translations(fd, ['caption'] as const));
    revalidateSite();
    return { ok: true, message: 'Đã lưu chú thích.' };
  });
}

export async function deleteGalleryImageAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = optionalInt(fd, 'id');
  if (id !== null) await deleteImage(deleteGalleryImage(id));
  revalidateSite();
}

export async function reorderGalleryAction(ids: number[]): Promise<void> {
  await requireAdmin();
  reorderGallery(parseIds(ids));
  revalidateSite();
}
