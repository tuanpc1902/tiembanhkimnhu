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
