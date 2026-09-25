import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { getConfig } from '@/lib/config';
import { resolveUploadPath } from './path';
import { forgetResizedImages } from './resize';
import { UploadError, assertValidImage } from './validate';

export async function saveImage(input: Uint8Array, opts: { uploadsDir?: string; now?: Date } = {}): Promise<string> {
  assertValidImage(input);
  let out: Buffer;
  try {
    out = await sharp(input).rotate().resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
  } catch {
    // Passed the magic-byte check but cannot be decoded (truncated or corrupt file).
    throw new UploadError('Ảnh bị hỏng hoặc không đọc được.');
  }
  const hash = crypto.createHash('sha1').update(out).digest('hex').slice(0, 16);
  const now = opts.now ?? new Date();
  const rel = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}/${hash}.webp`;
  const abs = path.join(opts.uploadsDir ?? getConfig().uploadsDir, rel);
  await fs.mkdir(path.dirname(abs), { recursive: true });
  await fs.writeFile(abs, out);
  return rel;
}

export async function deleteImage(rel: string | null | undefined, uploadsDir?: string): Promise<void> {
  if (!rel) return;
  const abs = resolveUploadPath(rel, uploadsDir);
  if (abs) await fs.rm(abs, { force: true });
  await forgetResizedImages(rel);
}
