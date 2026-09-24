import { ensureAdmin } from '@/lib/auth/users';
import { findCategoryIdBySlug, saveCategory } from '@/lib/content/categories';
import { findMenuItemByName, saveMenuItem } from '@/lib/content/menu';
import { pageExists, savePage, type PageKey } from '@/lib/content/pages';
import { getSettingsForEdit, saveSettings, TEXT_KEYS, type PlainKey, type TextKey } from '@/lib/content/settings';
import { DEMO_ITEMS, SEED_CATEGORIES, SEED_PAGES, SEED_SETTINGS_PLAIN, SEED_SETTINGS_TEXT } from './seed-data';

export async function seedDefaults(opts: { admin?: { email: string; password: string }; demo?: boolean } = {}) {
  const summary = { categories: 0, pages: 0, settingsFilled: 0, demoItems: 0, adminCreated: false };

  for (const c of SEED_CATEGORIES) {
    if (findCategoryIdBySlug(c.slug) !== undefined) continue;
    const parentId = c.parent ? (findCategoryIdBySlug(c.parent) ?? null) : null;
    saveCategory({ slug: c.slug, parentId, isSeasonal: !!c.seasonal, isActive: true, name: { vi: { name: c.vi }, en: { name: c.en } } });
    summary.categories++;
  }

  for (const [key, text] of Object.entries(SEED_PAGES) as Array<[PageKey, { vi: { title: string; body: string }; en: { title: string; body: string } }]>) {
    if (pageExists(key)) continue;
    savePage(key, { vi: { ...text.vi }, en: { ...text.en } });
    summary.pages++;
  }

  const settings = getSettingsForEdit();
  for (const [key, value] of Object.entries(SEED_SETTINGS_PLAIN) as Array<[PlainKey, string]>) {
    if (settings.plain[key] === '') {
      settings.plain[key] = value;
      summary.settingsFilled++;
    }
  }
  for (const key of TEXT_KEYS) {
    const seed = (SEED_SETTINGS_TEXT as Partial<Record<TextKey, { vi: string; en: string }>>)[key];
    if (!seed) continue;
    for (const locale of ['vi', 'en'] as const) {
      if (settings.text[key][locale].value === '') {
        settings.text[key][locale].value = seed[locale];
        summary.settingsFilled++;
      }
    }
  }
  if (summary.settingsFilled > 0) saveSettings(settings);

  if (opts.demo) {
    for (const d of DEMO_ITEMS) {
      const categoryId = findCategoryIdBySlug(d.category);
      if (categoryId === undefined || findMenuItemByName(categoryId, d.vi) !== undefined) continue;
      saveMenuItem({
        categoryId, price: d.price, image: null, isAvailable: true, isFeatured: !!d.featured,
        text: { vi: { name: d.vi, description: '' }, en: { name: d.en, description: '' } },
      });
      summary.demoItems++;
    }
  }

  if (opts.admin) summary.adminCreated = (await ensureAdmin(opts.admin.email, opts.admin.password)).created;
  return summary;
}
