import { getConfig } from '@/lib/config';

export class UploadError extends Error {}

const ascii = (b: Uint8Array, from: number, to: number) => String.fromCharCode(...b.slice(from, to));

export function detectImageType(b: Uint8Array): 'jpeg' | 'png' | 'webp' | 'gif' | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  if (b.length >= 8 && b[0] === 0x89 && ascii(b, 1, 4) === 'PNG') return 'png';
  if (b.length >= 12 && ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WEBP') return 'webp';
  if (b.length >= 6 && (ascii(b, 0, 6) === 'GIF87a' || ascii(b, 0, 6) === 'GIF89a')) return 'gif';
  return null;
}

export function assertValidImage(buf: Uint8Array, maxBytes = getConfig().maxUploadBytes): void {
  if (buf.length === 0) throw new UploadError('Tệp trống.');
  if (buf.length > maxBytes) throw new UploadError('Ảnh vượt quá 10 MB.');
  if (!detectImageType(buf)) throw new UploadError('Chỉ chấp nhận ảnh JPG, PNG, WebP hoặc GIF.');
}
