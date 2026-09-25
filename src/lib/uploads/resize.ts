import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { IMAGE_WIDTHS, resolveUploadPath } from './path';

const CACHE_ROOT = path.join(os.tmpdir(), 'kimnhu-image-cache');

/** Where a resized copy is kept. Uploads are content-addressed, so a cached copy can never go stale. */
export const variantPath = (rel: string, width: number): string => path.join(CACHE_ROOT, String(width), rel.replace(/\//g, '_'));

/** A copy of an uploaded photo scaled down to `width` (never enlarged), cached on disk; null when the photo does not exist. */
export async function getResizedImage(rel: string, width: number, uploadsDir?: string): Promise<Buffer | null> {
  const original = resolveUploadPath(rel, uploadsDir);
  if (!original) return null;
  let source: Buffer;
  try {
    source = await fs.readFile(original); // decode from memory: sharp would keep the file open (locks it on Windows)
  } catch {
    return null;
  }
  const cached = variantPath(rel, width);
  try {
    return await fs.readFile(cached);
  } catch {
    /* not cached yet */
  }
  const out = await sharp(source).resize({ width, withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
  await fs.mkdir(path.dirname(cached), { recursive: true });
  const tmp = `${cached}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, out);
  await fs.rename(tmp, cached).catch(() => fs.rm(tmp, { force: true })); // another request may have won the race
  return out;
}

export async function forgetResizedImages(rel: string): Promise<void> {
  await Promise.all(IMAGE_WIDTHS.map((w) => fs.rm(variantPath(rel, w), { force: true })));
}
