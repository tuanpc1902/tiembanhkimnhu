'use server';

import { guarded, revalidateSite, type ActionState } from '@/lib/admin/action-helpers';
import { bool, str, translations } from '@/lib/admin/form';
import { requireAdmin } from '@/lib/auth/guard';
import { PLAIN_KEYS, TEXT_KEYS, saveSettings, type SettingsInput } from '@/lib/content/settings';

export async function saveSettingsAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireAdmin();
  return guarded(async () => {
    const plain = Object.fromEntries(
      PLAIN_KEYS.map((k) => [k, k === 'seasonalBannerEnabled' ? (bool(fd, k) ? '1' : '') : str(fd, k)]),
    ) as SettingsInput['plain'];
    const byLocale = translations(fd, TEXT_KEYS);
    const text = Object.fromEntries(
      TEXT_KEYS.map((k) => [k, { vi: { value: byLocale.vi[k] }, en: { value: byLocale.en[k] } }]),
    ) as SettingsInput['text'];
    saveSettings({ plain, text });
    revalidateSite();
  });
}
