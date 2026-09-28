'use server';

import { redirect } from 'next/navigation';
import { guarded, revalidateSite, type ActionState } from '@/lib/admin/action-helpers';
import { fileBytes, optionalInt, str, translations } from '@/lib/admin/form';
import { requireAdmin } from '@/lib/auth/guard';
import { fromDatetimeLocal } from '@/lib/datetime';
import { deletePost, getPostForEdit, savePost } from '@/lib/content/posts';
import { saveImage } from '@/lib/uploads/process';
import { releaseImage } from '@/lib/uploads/release';

export async function savePostAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  return guarded(async () => {
    const id = optionalInt(fd, 'id') ?? undefined;
    const publishedAt = fromDatetimeLocal(str(fd, 'publishedAt')); // parsed before any upload so a typo leaves no file behind
    const existingCover = id !== undefined ? (getPostForEdit(id)?.coverImage ?? null) : null;
    let coverImage = fd.get('removeImage') === 'on' ? null : existingCover;
    let newCover: string | null = null;
    const upload = await fileBytes(fd, 'image');
    if (upload) {
      newCover = await saveImage(upload);
      coverImage = newCover;
    }
    try {
      savePost({
        id,
        publishedAt,
        coverImage,
        status: str(fd, 'status') === 'published' ? 'published' : 'draft',
        text: translations(fd, ['title', 'excerpt', 'body'] as const),
      });
    } catch (e) {
      await releaseImage(newCover);
      throw e;
    }
    if (existingCover && existingCover !== coverImage) await releaseImage(existingCover);
    revalidateSite();
    redirect('/admin/news?saved=1');
  });
}

export async function deletePostAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = optionalInt(fd, 'id');
  if (id !== null) await releaseImage(deletePost(id));
  revalidateSite();
  redirect('/admin/news?saved=deleted');
}
