'use server';

import { guarded, revalidateSite, type ActionState } from '@/lib/admin/action-helpers';
import { bool, fileBytes, str, translations } from '@/lib/admin/form';
import { requireAdmin } from '@/lib/auth/guard';
import { PLAIN_KEYS, TEXT_KEYS, getSettingsForEdit, saveSettings, type SettingsInput } from '@/lib/content/settings';
import { saveImage } from '@/lib/uploads/process';
import { releaseImage } from '@/lib/uploads/release';

export async function saveSettingsAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  return guarded(async () => {
    const plain = Object.fromEntries(
      PLAIN_KEYS.map((k) => [k, k === 'seasonalBannerEnabled' ? (bool(fd, k) ? '1' : '') : str(fd, k)]),
    ) as SettingsInput['plain'];

    // The hero photo is not a text field: keep the saved one unless a new file is chosen or removal is ticked.
    const existingHero = getSettingsForEdit().plain.heroImage;
    // An explicit "remove" wins even if a file is still selected in the form.
    const remove = fd.get('removeHero') === 'on';
    let hero = remove ? '' : existingHero;
    let newHero: string | null = null;
    const upload = remove ? null : await fileBytes(fd, 'heroFile');
    if (upload) {
      newHero = await saveImage(upload);
      hero = newHero;
    }
    plain.heroImage = hero;

    const byLocale = translations(fd, TEXT_KEYS);
    const text = Object.fromEntries(
      TEXT_KEYS.map((k) => [k, { vi: { value: byLocale.vi[k] }, en: { value: byLocale.en[k] } }]),
    ) as SettingsInput['text'];

    try {
      saveSettings({ plain, text });
    } catch (e) {
      await releaseImage(newHero);
      throw e;
    }
    if (existingHero && existingHero !== hero) await releaseImage(existingHero);
    revalidateSite();
  });
}
