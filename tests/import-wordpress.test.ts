import { describe, it, expect, beforeEach } from 'vitest';
import sharp from 'sharp';
import { resetDbForTests } from '@/db/client';
import { seedDefaults } from '@/lib/seed';
import { listMenuItems } from '@/lib/content/menu';
import { findCategoryIdBySlug } from '@/lib/content/categories';
import { importRecords, mapStoreProduct, pickLocalCategory, stripHtml, type ImportRecord } from '@/lib/import/wordpress';

describe('stripHtml', () => {
  it('removes tags, decodes entities and collapses whitespace', () => {
    expect(stripHtml('<p>Bánh &amp; kem&nbsp;ngon</p><ul><li>a</li></ul>')).toBe('Bánh & kem ngon a');
    expect(stripHtml('<script>alert(1)</script>Xin chào')).toBe('Xin chào');
    expect(stripHtml('Tiramisu &#8211; 6&quot;')).toBe('Tiramisu – 6"');
    expect(stripHtml('Hiểu&hellip; &ldquo;Kim Như&rdquo;')).toBe('Hiểu… “Kim Như”');
  });
});

describe('mapStoreProduct', () => {
  it('maps a WooCommerce Store API product', () => {
    const r = mapStoreProduct({
      id: 42,
      name: 'Tiramisu Premium',
      short_description: '<p>Ngon &amp; béo</p>',
      description: '<p>Dài hơn</p>',
      prices: { price: '135000', currency_minor_unit: 0 },
      images: [{ src: 'https://tiembanhkimnhu.com/wp-content/uploads/t.jpg' }],
      categories: [{ slug: 'tiramisu', name: 'Tiramisu' }],
      is_in_stock: true,
    });
    expect(r).toEqual({
      sourceId: 42, name: 'Tiramisu Premium', description: 'Ngon & béo', price: 135000,
      imageUrl: 'https://tiembanhkimnhu.com/wp-content/uploads/t.jpg', isAvailable: true,
      wpCategories: [{ slug: 'tiramisu', name: 'Tiramisu' }], include: true,
    });
  });

  it('handles missing prices, images and out-of-stock', () => {
    const r = mapStoreProduct({ id: 1, name: 'X', is_in_stock: false });
    expect(r).toMatchObject({ price: 0, imageUrl: null, description: '', isAvailable: false, wpCategories: [] });
  });

  it('applies the currency minor unit', () => {
    expect(mapStoreProduct({ id: 1, name: 'X', prices: { price: '12500', currency_minor_unit: 2 } }).price).toBe(125);
  });
});

describe('pickLocalCategory', () => {
  it.each([
    [[{ slug: 'banh-trung-thu', name: 'Bánh Trung Thu' }], 'banh-trung-thu'],
    [[{ slug: 'banh-kem', name: 'Bánh kem' }, { slug: 'tiramisu', name: 'Tiramisu' }], 'tiramisu'],
    [[{ slug: 'bento', name: 'Bánh Bento' }], 'bento'],
    [[{ slug: 'banh-kem-cho-nu', name: 'Bánh kem cho nữ' }], 'banh-kem-cho-nu'],
    [[{ slug: 'banh-kem-cho-nam', name: 'Bánh kem cho nam' }], 'banh-kem-cho-nam'],
    [[{ slug: 'banh-bao', name: 'Bánh bao sỉ' }], 'banh-bao-si'],
    [[{ slug: 'banh-kem', name: 'Bánh kem' }], 'banh-kem'],
    [[{ slug: 'khac', name: 'Khác' }], 'banh-ngot'],
    [[], 'banh-ngot'],
  ])('%j → %s', (wp, expected) => {
    expect(pickLocalCategory(wp)).toBe(expected);
  });
});

describe('importRecords', () => {
  let png: Buffer;
  const record = (over: Partial<ImportRecord> = {}): ImportRecord => ({
    sourceId: 1, name: 'Tiramisu Premium', description: 'Ngon', price: 135000, imageUrl: 'https://x/t.jpg',
    isAvailable: true, wpCategories: [{ slug: 'tiramisu', name: 'Tiramisu' }], include: true, ...over,
  });

  beforeEach(async () => {
    resetDbForTests();
    await seedDefaults();
    png = await sharp({ create: { width: 12, height: 12, channels: 3, background: '#c68b4b' } }).png().toBuffer();
  });

  it('imports included records into the mapped category with a downloaded photo', async () => {
    const res = await importRecords([record()], { downloadImage: async () => png });
    expect(res).toEqual({ imported: 1, skipped: 0, imageFailures: 0 });
    const [item] = listMenuItems('vi');
    expect(item).toMatchObject({ name: 'Tiramisu Premium', price: 135000, categoryId: findCategoryIdBySlug('tiramisu') });
    expect(item.image).toMatch(/\.webp$/);
  });

  it('skips excluded records and is idempotent on re-run', async () => {
    const dl = async () => png;
    expect((await importRecords([record({ include: false })], { downloadImage: dl })).skipped).toBe(1);
    await importRecords([record()], { downloadImage: dl });
    const again = await importRecords([record()], { downloadImage: dl });
    expect(again).toEqual({ imported: 0, skipped: 1, imageFailures: 0 });
    expect(listMenuItems('vi')).toHaveLength(1);
  });

  it('still imports the item when the photo cannot be downloaded or is not an image', async () => {
    const failing = await importRecords([record()], { downloadImage: async () => { throw new Error('404'); } });
    expect(failing).toEqual({ imported: 1, skipped: 0, imageFailures: 1 });
    const html = await importRecords([record({ name: 'B', sourceId: 2 })], { downloadImage: async () => new TextEncoder().encode('<html>') });
    expect(html.imageFailures).toBe(1);
    expect(listMenuItems('vi').every((i) => i.image === null)).toBe(true);
  });

  it('falls back to the pastry category for unknown categories and needs no image when none is given', async () => {
    await importRecords([record({ name: 'Lạ', wpCategories: [{ slug: 'khac', name: 'Khác' }], imageUrl: null })], { downloadImage: async () => png });
    expect(listMenuItems('vi')[0].categoryId).toBe(findCategoryIdBySlug('banh-ngot'));
  });

  it('fails loudly when categories were never seeded', async () => {
    resetDbForTests();
    await expect(importRecords([record()], { downloadImage: async () => png })).rejects.toThrow(/seed/i);
  });
});
