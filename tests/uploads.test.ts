import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { UploadError, assertValidImage, detectImageType } from '@/lib/uploads/validate';
import { isUploadPath, resolveUploadPath, imageUrl } from '@/lib/uploads/path';
import { saveImage, deleteImage } from '@/lib/uploads/process';
import { GET } from '@/app/uploads/[...path]/route';

let dir: string;
let png: Buffer;

beforeAll(async () => {
  sharp.cache(false); // Windows: sharp's file cache keeps handles open and breaks cleanup
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kn-up-'));
  process.env.UPLOADS_DIR = dir;
  png = await sharp({ create: { width: 40, height: 30, channels: 3, background: '#c68b4b' } }).png().toBuffer();
});
afterAll(async () => {
  await fs.rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

describe('validation', () => {
  it('detects real image types by magic bytes', async () => {
    expect(detectImageType(png)).toBe('png');
    const jpg = await sharp({ create: { width: 4, height: 4, channels: 3, background: '#fff' } }).jpeg().toBuffer();
    expect(detectImageType(jpg)).toBe('jpeg');
    const webp = await sharp({ create: { width: 4, height: 4, channels: 3, background: '#fff' } }).webp().toBuffer();
    expect(detectImageType(webp)).toBe('webp');
    expect(detectImageType(Buffer.from('GIF89a....'))).toBe('gif');
  });

  it('rejects SVG/HTML pretending to be an image, empty and oversize files', () => {
    expect(() => assertValidImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toThrow(UploadError);
    expect(() => assertValidImage(Buffer.from('<html><script>alert(1)</script></html>'))).toThrow(UploadError);
    expect(() => assertValidImage(Buffer.alloc(0))).toThrow(UploadError);
    expect(() => assertValidImage(Buffer.concat([png, Buffer.alloc(11 * 1024 * 1024)]))).toThrow(/10 MB/);
  });
});

describe('saveImage', () => {
  it('stores a resized WebP at yyyy/mm/hash.webp and returns the relative path', async () => {
    const big = await sharp({ create: { width: 3000, height: 2000, channels: 3, background: '#4a2f22' } }).png().toBuffer();
    const rel = await saveImage(big, { now: new Date(Date.UTC(2026, 8, 24)) });
    expect(rel).toMatch(/^2026\/09\/[a-f0-9]{16}\.webp$/);
    const meta = await sharp(path.join(dir, rel)).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.width).toBe(1600);
    expect(isUploadPath(rel)).toBe(true);
    expect(imageUrl(rel)).toBe(`/uploads/${rel}`);
  });

  it('reports an undecodable image (valid magic bytes) as an UploadError, not a crash', async () => {
    const broken = new Uint8Array([0xff, 0xd8, 0xff, ...Buffer.from('<html>not a jpeg</html>')]);
    const truncated = png.subarray(0, 40);
    await expect(saveImage(broken)).rejects.toThrow(UploadError);
    await expect(saveImage(truncated)).rejects.toThrow(UploadError);
    await expect(saveImage(broken)).rejects.toThrow(/hỏng|đọc/);
  });

  it('writes nothing when validation fails', async () => {
    const before = await fs.readdir(dir);
    await expect(saveImage(Buffer.from('<svg/>'))).rejects.toThrow(UploadError);
    expect(await fs.readdir(dir)).toEqual(before);
  });

  it('deleteImage removes the file and ignores unsafe or missing paths', async () => {
    const rel = await saveImage(png);
    await deleteImage(rel);
    await expect(fs.stat(path.join(dir, rel))).rejects.toThrow();
    await expect(deleteImage('../../etc/passwd')).resolves.toBeUndefined();
    await expect(deleteImage(null)).resolves.toBeUndefined();
  });
});

describe('path safety and serving', () => {
  it('only accepts the exact generated path shape', () => {
    expect(isUploadPath('2026/09/0123456789abcdef.webp')).toBe(true);
    for (const bad of ['../x.webp', '2026/09/../../data/app.db', '2026/09/abc.webp', '2026/09/0123456789abcdef.png', '/etc/passwd', '']) {
      expect(isUploadPath(bad)).toBe(false);
      expect(resolveUploadPath(bad, dir)).toBeNull();
    }
  });

  it('serves a saved image with immutable caching', async () => {
    const rel = await saveImage(png);
    const res = await GET(new Request('http://x/uploads/' + rel), { params: Promise.resolve({ path: rel.split('/') }) });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/webp');
    expect(res.headers.get('cache-control')).toContain('immutable');
  });

  it('returns 404 for traversal attempts and missing files', async () => {
    const attempts = [
      ['..', '..', 'data', 'app.db'],
      ['..%2F..%2Fdata%2Fapp.db'],
      ['2026', '09', '..%2F..%2Fapp.db'],
      ['2026', '09', '0123456789abcdef.webp'],
    ];
    for (const parts of attempts) {
      const res = await GET(new Request('http://x/uploads/' + parts.join('/')), { params: Promise.resolve({ path: parts }) });
      expect(res.status).toBe(404);
    }
  });
});
