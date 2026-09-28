'use server';

import { guarded, revalidateSite, type ActionState } from '@/lib/admin/action-helpers';
import { bool, fileBytes, str, translations } from '@/lib/admin/form';
import { requireAdmin } from '@/lib/auth/guard';
import { IMAGE_KEYS, PLAIN_KEYS, TEXT_KEYS, getSettingsForEdit, saveSettings, type SettingsInput } from '@/lib/content/settings';
import { saveImage } from '@/lib/uploads/process';
import { releaseImage } from '@/lib/uploads/release';

/** Form field names of each picture setting: the file input and the "remove" tick box. */
const IMAGE_FIELDS = {
  heroImage: { file: 'heroFile', remove: 'removeHero' },
  logo: { file: 'logoFile', remove: 'removeLogo' },
  favicon: { file: 'faviconFile', remove: 'removeFavicon' },
} as const;

export async function saveSettingsAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  return guarded(async () => {
    const plain = Object.fromEntries(
      PLAIN_KEYS.map((k) => [k, k === 'seasonalBannerEnabled' ? (bool(fd, k) ? '1' : '') : str(fd, k)]),
    ) as SettingsInput['plain'];

    // Pictures are not text fields: keep the saved one unless a new file is chosen or removal is ticked.
    const existing = getSettingsForEdit().plain;
    const added: string[] = []; // new files, to be deleted again if saving fails
    try {
      for (const key of IMAGE_KEYS) {
        const { file, remove } = IMAGE_FIELDS[key];
        // An explicit "remove" wins even if a file is still selected in the form.
        const removed = fd.get(remove) === 'on';
        const upload = removed ? null : await fileBytes(fd, file);
        if (upload) {
          const saved = await saveImage(upload);
          added.push(saved);
          plain[key] = saved;
        } else {
          plain[key] = removed ? '' : existing[key];
        }
      }

      const byLocale = translations(fd, TEXT_KEYS);
      const text = Object.fromEntries(
        TEXT_KEYS.map((k) => [k, { vi: { value: byLocale.vi[k] }, en: { value: byLocale.en[k] } }]),
      ) as SettingsInput['text'];
      saveSettings({ plain, text });
    } catch (e) {
      for (const rel of added) await releaseImage(rel);
      throw e;
    }
    for (const key of IMAGE_KEYS) {
      if (existing[key] && existing[key] !== plain[key]) await releaseImage(existing[key]);
    }
    revalidateSite();
  });
}
