import path from 'node:path';
import { getConfig } from '@/lib/config';

const SHAPE = /^\d{4}\/\d{2}\/[a-f0-9]{16}\.webp$/;

export const isUploadPath = (rel: string): boolean => SHAPE.test(rel);

export function resolveUploadPath(rel: string, root = getConfig().uploadsDir): string | null {
  if (!isUploadPath(rel)) return null;
  const base = path.resolve(root);
  const abs = path.resolve(base, rel);
  return abs.startsWith(base + path.sep) ? abs : null;
}

export const imageUrl = (rel: string | null | undefined): string | null => (rel ? `/uploads/${rel}` : null);

/** Widths (px) an uploaded photo can be requested at, `/uploads/<path>?w=<width>`. A fixed list keeps the cache small and stops anyone from asking for arbitrary sizes. */
export const IMAGE_WIDTHS = [320, 480, 640, 960, 1280] as const;

export function parseWidth(value: string | null): number | null {
  if (value === null || !/^\d{3,4}$/.test(value)) return null;
  const n = Number(value);
  return (IMAGE_WIDTHS as readonly number[]).includes(n) ? n : null;
}

/** `srcset` for a photo served from /uploads (browsers then download only the size they need); undefined for anything else. */
export function imageSrcSet(url: string | null | undefined): string | undefined {
  if (!url || !url.startsWith('/uploads/') || url.includes('?')) return undefined;
  return IMAGE_WIDTHS.map((w) => `${url}?w=${w} ${w}w`).join(', ');
}
