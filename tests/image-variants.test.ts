import { describe, it, expect, beforeEach } from 'vitest';
import sharp from 'sharp';
import { saveImage, deleteImage } from '@/lib/uploads/process';
import { IMAGE_WIDTHS, imageSrcSet, parseWidth } from '@/lib/uploads/path';
import { getResizedImage } from '@/lib/uploads/resize';
import { GET } from '@/app/uploads/[...path]/route';

let rel: string;

beforeEach(async () => {
  const photo = await sharp({ create: { width: 1400, height: 1000, channels: 3, background: '#c68b4b' } })
    .composite([{ input: Buffer.from('<svg width="1400" height="1000"><circle cx="700" cy="500" r="300" fill="#fff"/></svg>') }])
    .png()
    .toBuffer();
  rel = await saveImage(new Uint8Array(photo));
});

describe('parseWidth', () => {
  it('accepts only the widths the site uses, so nobody can make the server render arbitrary sizes', () => {
    for (const w of IMAGE_WIDTHS) expect(parseWidth(String(w))).toBe(w);
    for (const bad of [null, undefined, '', '0', '-320', '321', '99999', 'abc', '320.5', '320px', '1e3']) expect(parseWidth(bad ?? null)).toBeNull();
  });
});

describe('imageSrcSet', () => {
  it('lists every width for an uploaded image and nothing for other URLs', () => {
    const s = imageSrcSet('/uploads/2026/09/0123456789abcdef.webp');
    expect(s).toBe(IMAGE_WIDTHS.map((w) => `/uploads/2026/09/0123456789abcdef.webp?w=${w} ${w}w`).join(', '));
    expect(imageSrcSet('https://old.example/photo.jpg')).toBeUndefined();
    expect(imageSrcSet(null)).toBeUndefined();
  });
});

describe('getResizedImage', () => {
  it('returns a narrower, smaller WebP and keeps the aspect ratio', async () => {
    const out = await getResizedImage(rel, 320);
    expect(out).not.toBeNull();
    const meta = await sharp(out!).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.width).toBe(320);
    expect(meta.height).toBe(229); // 1400x1000 → 320x229
  });

  it('never enlarges: a width above the original returns the original size', async () => {
    const out = await getResizedImage(rel, 1280);
    expect((await sharp(out!).metadata()).width).toBe(1280); // original is 1400 wide, so 1280 is a real downsize
    const small = await saveImage(new Uint8Array(await sharp({ create: { width: 200, height: 100, channels: 3, background: '#123' } }).png().toBuffer()));
    expect((await sharp((await getResizedImage(small, 640))!).metadata()).width).toBe(200);
  });

  it('is served from a cache the second time and refuses paths that are not uploads', async () => {
    const a = await getResizedImage(rel, 480);
    const b = await getResizedImage(rel, 480);
    expect(b!.equals(a!)).toBe(true);
    expect(await getResizedImage('../../etc/passwd', 480)).toBeNull();
    expect(await getResizedImage('2026/09/ffffffffffffffff.webp', 480)).toBeNull(); // does not exist
  });

  it('is forgotten when the image is deleted', async () => {
    await getResizedImage(rel, 640);
    await deleteImage(rel);
    expect(await getResizedImage(rel, 640)).toBeNull();
  });
});

describe('GET /uploads/<path>?w=', () => {
  const call = (r: string, query = '') => GET(new Request(`http://x/uploads/${r}${query}`), { params: Promise.resolve({ path: r.split('/') }) });

  it('serves the original without ?w and a smaller variant with an allowed width, both cacheable forever', async () => {
    const full = await call(rel);
    const small = await call(rel, '?w=480');
    expect(full.status).toBe(200);
    expect(small.status).toBe(200);
    expect(small.headers.get('content-type')).toBe('image/webp');
    expect(small.headers.get('cache-control')).toContain('immutable');
    const [fb, sb] = [Buffer.from(await full.arrayBuffer()), Buffer.from(await small.arrayBuffer())];
    expect(sb.length).toBeLessThan(fb.length);
    expect((await sharp(sb).metadata()).width).toBe(480);
  });

  it('ignores a width that is not allowed (serves the original) and still 404s for missing or hostile paths', async () => {
    const odd = await call(rel, '?w=333');
    expect((await sharp(Buffer.from(await odd.arrayBuffer())).metadata()).width).toBe(1400);
    expect((await call('2026/09/ffffffffffffffff.webp', '?w=480')).status).toBe(404);
    expect((await GET(new Request('http://x/uploads/..%2Fx'), { params: Promise.resolve({ path: ['..', 'x'] }) })).status).toBe(404);
  });
});
