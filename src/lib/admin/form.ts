import { ValidationError, type TranslationInput } from '@/lib/content/translations';
import { LOCALES } from '@/lib/i18n/locales';

export function str(fd: FormData, name: string): string {
  const v = fd.get(name);
  return typeof v === 'string' ? v.trim() : '';
}

export function optionalInt(fd: FormData, name: string): number | null {
  const v = str(fd, name);
  if (v === '') return null;
  const n = Number(v);
  return Number.isInteger(n) ? n : null;
}

export const bool = (fd: FormData, name: string): boolean => fd.get(name) === 'on';

export function money(fd: FormData, name: string): number {
  const digits = str(fd, name).replace(/[.,\s]/g, '');
  return /^\d+$/.test(digits) ? Number(digits) : NaN;
}

export function translations<F extends string>(fd: FormData, fields: readonly F[]): TranslationInput<F> {
  const out = {} as TranslationInput<F>;
  for (const locale of LOCALES) {
    out[locale] = Object.fromEntries(fields.map((f) => [f, str(fd, `${f}_${locale}`)])) as Record<F, string>;
  }
  return out;
}

export function parseIds(value: unknown): number[] {
  if (!Array.isArray(value) || !value.every((v) => Number.isInteger(v) && v > 0)) {
    throw new ValidationError('Danh sách sắp xếp không hợp lệ.');
  }
  return value as number[];
}

export async function fileBytes(fd: FormData, name: string): Promise<Uint8Array | null> {
  const v = fd.get(name);
  if (!(v instanceof File) || v.size === 0) return null;
  return new Uint8Array(await v.arrayBuffer());
}

export async function filesBytes(fd: FormData, name: string): Promise<Uint8Array[]> {
  const out: Uint8Array[] = [];
  for (const v of fd.getAll(name)) {
    if (v instanceof File && v.size > 0) out.push(new Uint8Array(await v.arrayBuffer()));
  }
  return out;
}
