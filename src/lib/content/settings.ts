import { and, eq } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { shopSettings, shopSettingTranslations } from '@/db/schema';
import { localize } from '@/lib/i18n/localize';
import { LOCALES, type Locale } from '@/lib/i18n/locales';
import { isUploadPath } from '@/lib/uploads/path';
import { normalizeTranslations, toTranslationInput, ValidationError, type TranslationInput } from './translations';

export const PLAIN_KEYS = ['phone', 'email', 'zalo', 'facebook', 'facebookBao', 'tiktok', 'address', 'mapLink', 'seasonalBannerEnabled', 'heroImage', 'logo', 'favicon'] as const;
/** Settings that hold an uploaded picture (a path under /uploads); they are kept by the upload form, not typed in. */
export const IMAGE_KEYS = ['heroImage', 'logo', 'favicon'] as const;
export const TEXT_KEYS = ['tagline', 'aboutText', 'openingHours', 'deliveryNote', 'certifications', 'seasonalBannerTitle', 'seasonalBannerText', 'topBar', 'companyInfo', 'deliveryPartners', 'deliveryPolicy', 'highlights'] as const;
export type PlainKey = (typeof PLAIN_KEYS)[number];
export type TextKey = (typeof TEXT_KEYS)[number];
export type Settings = Record<PlainKey, string> & Record<TextKey, string>;
export type SettingsInput = { plain: Record<PlainKey, string>; text: Record<TextKey, TranslationInput<'value'>> };

const URL_KEYS: PlainKey[] = ['zalo', 'facebook', 'facebookBao', 'tiktok', 'mapLink'];
const LABELS: Record<PlainKey, string> = {
  phone: 'Điện thoại', email: 'Email', zalo: 'Zalo', facebook: 'Facebook (fanpage tiệm)', facebookBao: 'Facebook (fanpage bánh bao)', tiktok: 'TikTok',
  address: 'Địa chỉ', mapLink: 'Liên kết bản đồ', seasonalBannerEnabled: 'Banner theo mùa', heroImage: 'Ảnh trang chủ', logo: 'Logo', favicon: 'Biểu tượng tab trình duyệt',
};

export function isHttpUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, '')}`;
}

function validatePlain(plain: Record<PlainKey, string>): void {
  for (const key of URL_KEYS) {
    const v = plain[key].trim();
    if (v && !isHttpUrl(v)) throw new ValidationError(`${LABELS[key]} phải là đường dẫn bắt đầu bằng http:// hoặc https://.`);
  }
  for (const key of IMAGE_KEYS) {
    const path = plain[key].trim();
    if (path && !isUploadPath(path)) throw new ValidationError(`${LABELS[key]} không hợp lệ.`);
  }
  const phone = plain.phone.trim();
  if (phone && !/^[0-9+().\s-]{6,20}$/.test(phone)) throw new ValidationError('Số điện thoại không hợp lệ.');
  const email = plain.email.trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ValidationError('Email không hợp lệ.');
}

export function getSettings(locale: Locale): Settings {
  const db = getDb();
  const plainRows = db.select().from(shopSettings).all();
  const textRows = db.select().from(shopSettingTranslations).all();
  const out = {} as Settings;
  for (const k of PLAIN_KEYS) out[k] = plainRows.find((r) => r.key === k)?.value ?? '';
  for (const k of TEXT_KEYS) out[k] = localize(textRows.filter((r) => r.key === k), locale, ['value'] as const).value;
  return out;
}

export function getSettingsForEdit(): SettingsInput {
  const db = getDb();
  const plainRows = db.select().from(shopSettings).all();
  const textRows = db.select().from(shopSettingTranslations).all();
  const plain = Object.fromEntries(PLAIN_KEYS.map((k) => [k, plainRows.find((r) => r.key === k)?.value ?? ''])) as Record<PlainKey, string>;
  const text = Object.fromEntries(
    TEXT_KEYS.map((k) => [k, toTranslationInput(textRows.filter((r) => r.key === k), ['value'] as const)]),
  ) as Record<TextKey, TranslationInput<'value'>>;
  return { plain, text };
}

export function saveSettings(input: SettingsInput): void {
  const plain = Object.fromEntries(PLAIN_KEYS.map((k) => [k, (input.plain[k] ?? '').trim()])) as Record<PlainKey, string>;
  validatePlain(plain);
  getDb().transaction((tx) => {
    for (const k of PLAIN_KEYS) {
      if (plain[k] === '') tx.delete(shopSettings).where(eq(shopSettings.key, k)).run();
      else tx.insert(shopSettings).values({ key: k, value: plain[k] }).onConflictDoUpdate({ target: shopSettings.key, set: { value: plain[k] } }).run();
    }
    for (const k of TEXT_KEYS) {
      const rows = normalizeTranslations(input.text[k], ['value'] as const, [], k);
      for (const locale of LOCALES) {
        const value = rows.find((r) => r.locale === locale)?.value ?? '';
        if (value === '') tx.delete(shopSettingTranslations).where(and(eq(shopSettingTranslations.key, k), eq(shopSettingTranslations.locale, locale))).run();
        else {
          tx.insert(shopSettingTranslations)
            .values({ key: k, locale, value })
            .onConflictDoUpdate({ target: [shopSettingTranslations.key, shopSettingTranslations.locale], set: { value } })
            .run();
        }
      }
    }
  });
}
