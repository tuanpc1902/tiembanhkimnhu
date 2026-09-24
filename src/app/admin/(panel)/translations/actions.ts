'use server';

import { guarded, revalidateSite, type ActionState } from '@/lib/admin/action-helpers';
import { str } from '@/lib/admin/form';
import { requireAdmin } from '@/lib/auth/guard';
import { ValidationError } from '@/lib/content/translations';
import { saveStringRows } from '@/lib/i18n/ui-strings';

const KEY_RE = /^[a-z][a-zA-Z0-9]*(\.[a-zA-Z0-9]+)+$/;

export async function saveTranslationsAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  return guarded(async () => {
    const keys = new Set<string>();
    for (const name of fd.keys()) {
      const m = /^(vi|en):(.+)$/.exec(name);
      if (m) keys.add(m[2]);
    }
    const rows = [...keys].map((key) => ({ key, vi: str(fd, `vi:${key}`), en: str(fd, `en:${key}`) }));

    const newKey = str(fd, 'newKey');
    if (newKey) {
      if (!KEY_RE.test(newKey)) throw new ValidationError('Khoá mới chỉ gồm chữ, số và dấu chấm, ví dụ "promo.title".');
      if (!str(fd, 'newVi')) throw new ValidationError('Nhập nội dung tiếng Việt cho khoá mới.');
      rows.push({ key: newKey, vi: str(fd, 'newVi'), en: str(fd, 'newEn') });
    }

    saveStringRows(rows);
    revalidateSite();
    return { ok: true, message: 'Đã lưu bản dịch.' };
  });
}
