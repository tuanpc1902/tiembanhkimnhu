import sanitizeHtml from 'sanitize-html';
import { findCategoryIdBySlug } from '@/lib/content/categories';
import { findMenuItemByName, saveMenuItem } from '@/lib/content/menu';
import { foldText } from '@/lib/slug';
import { saveImage } from '@/lib/uploads/process';

export type StoreProduct = {
  id: number;
  name: string;
  short_description?: string;
  description?: string;
  prices?: { price?: string; currency_minor_unit?: number };
  images?: Array<{ src?: string }>;
  categories?: Array<{ slug: string; name: string }>;
  is_in_stock?: boolean;
};

export type ImportRecord = {
  sourceId: number;
  name: string;
  description: string;
  price: number;
  imageUrl: string | null;
  isAvailable: boolean;
  wpCategories: Array<{ slug: string; name: string }>;
  include: boolean;
};

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”' };

export function stripHtml(html: string): string {
  const spaced = html.replace(/<(br|\/p|\/li|\/div|\/h[1-6])[^>]*>/gi, ' ');
  const text = sanitizeHtml(spaced, { allowedTags: [], allowedAttributes: {}, disallowedTagsMode: 'discard' });
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, name: string) => ENTITIES[name.toLowerCase()] ?? m)
    .replace(/\s+/g, ' ')
    .trim();
}

export function mapStoreProduct(raw: StoreProduct): ImportRecord {
  const minor = raw.prices?.currency_minor_unit ?? 0;
  const price = Math.round(Number(raw.prices?.price ?? '0') / 10 ** minor);
  return {
    sourceId: raw.id,
    name: stripHtml(raw.name),
    description: stripHtml(raw.short_description || raw.description || '').slice(0, 500),
    price: Number.isFinite(price) && price > 0 ? price : 0,
    imageUrl: raw.images?.[0]?.src || null,
    isAvailable: raw.is_in_stock !== false,
    wpCategories: (raw.categories ?? []).map((c) => ({ slug: c.slug, name: stripHtml(c.name) })),
    include: true,
  };
}

// Most specific first. Each pattern is tested against the folded category name and slug.
const CATEGORY_RULES: Array<[RegExp, string]> = [
  [/trung-thu|mooncake/, 'banh-trung-thu'],
  [/tiramisu/, 'tiramisu'],
  [/bento/, 'bento'],
  [/\bmini\b/, 'mini'],
  [/cuoi|wedding/, 'banh-cuoi'],
  [/tre-em|children|\bkids?\b/, 'banh-kem-tre-em'],
  [/cho-nam|nam-gioi|for-him/, 'banh-kem-cho-nam'],
  [/cho-nu|nu-gioi|for-her/, 'banh-kem-cho-nu'],
  [/\bbao\b/, 'banh-bao-si'],
  [/teabreak/, 'teabreak'],
  [/banh-kem|\bcakes?\b/, 'banh-kem'],
];

function fold(v: string): string {
  return foldText(v).replace(/[^a-z0-9]+/g, '-');
}

export function pickLocalCategory(wp: Array<{ slug: string; name: string }>): string {
  const haystacks = wp.map((c) => `${fold(c.name)} ${fold(c.slug)}`);
  for (const [pattern, slug] of CATEGORY_RULES) {
    if (haystacks.some((h) => pattern.test(h))) return slug;
  }
  return 'banh-ngot';
}

export async function importRecords(
  records: ImportRecord[],
  deps: { downloadImage: (url: string) => Promise<Uint8Array> },
): Promise<{ imported: number; skipped: number; imageFailures: number }> {
  const result = { imported: 0, skipped: 0, imageFailures: 0 };
  for (const r of records) {
    if (!r.include) {
      result.skipped++;
      continue;
    }
    const categoryId = findCategoryIdBySlug(pickLocalCategory(r.wpCategories)) ?? findCategoryIdBySlug('banh-ngot');
    if (categoryId === undefined) throw new Error('Categories are missing. Run the seed first (npm run seed).');
    if (findMenuItemByName(categoryId, r.name) !== undefined) {
      result.skipped++;
      continue;
    }
    let image: string | null = null;
    if (r.imageUrl) {
      try {
        image = await saveImage(await deps.downloadImage(r.imageUrl));
      } catch {
        result.imageFailures++;
      }
    }
    saveMenuItem({
      categoryId,
      price: r.price,
      image,
      isAvailable: r.isAvailable,
      isFeatured: false,
      text: { vi: { name: r.name, description: r.description }, en: { name: '', description: '' } },
    });
    result.imported++;
  }
  return result;
}
