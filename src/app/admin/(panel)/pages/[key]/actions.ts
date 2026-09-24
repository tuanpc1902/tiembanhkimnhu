'use server';

import { guarded, revalidateSite, type ActionState } from '@/lib/admin/action-helpers';
import { str, translations } from '@/lib/admin/form';
import { requireAdmin } from '@/lib/auth/guard';
import { isPageKey, savePage } from '@/lib/content/pages';
import { ValidationError } from '@/lib/content/translations';

export async function savePageAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  return guarded(async () => {
    const key = str(fd, 'key');
    if (!isPageKey(key)) throw new ValidationError('Trang không tồn tại.');
    savePage(key, translations(fd, ['title', 'body'] as const));
    revalidateSite();
  });
}
