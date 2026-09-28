'use server';

import { guarded, revalidateSite, type ActionState } from '@/lib/admin/action-helpers';
import { optionalInt, str } from '@/lib/admin/form';
import { requireAdmin } from '@/lib/auth/guard';
import { saveMenuItemEnglish } from '@/lib/content/menu';
import { ValidationError } from '@/lib/content/translations';

export async function saveMenuEnglishAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  return guarded(async () => {
    const id = optionalInt(fd, 'id');
    if (id === null) throw new ValidationError('Món không hợp lệ.');
    saveMenuItemEnglish(id, { name: str(fd, 'name_en'), description: str(fd, 'description_en') });
    revalidateSite();
    return { ok: true, message: 'Đã lưu bản tiếng Anh.' };
  });
}
