import { ValidationError, type TranslationInput } from '@/lib/content/translations';
import { LOCALES } from '@/lib/i18n/locales';
import { MAX_PRICE } from '@/lib/limits';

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

/**
 * Reads a VND amount. Separators are accepted only as thousands groups ("1.350.000", "1,350,000", "1 350 000"),
 * so "12.5" is rejected instead of being read as 125; amounts above MAX_PRICE are rejected too.
 */
export function money(fd: FormData, name: string): number {
  const raw = str(fd, name);
  if (!/^(\d{1,3}([.,\s]\d{3})+|\d+)$/.test(raw)) return NaN;
  const value = Number(raw.replace(/[.,\s]/g, ''));
  return value <= MAX_PRICE ? value : NaN;
}

/** Query-string values may be repeated (`?q=a&q=b`); take the first string and ignore anything else. */
export function firstString(value: string | string[] | undefined): string | undefined {
  return typeof value === 'string' ? value : Array.isArray(value) ? value[0] : undefined;
}

/** A non-negative integer from a query-string value, or undefined when it is missing or malformed. */
export function intParam(value: string | string[] | undefined): number | undefined {
  const s = firstString(value);
  return s !== undefined && /^\d+$/.test(s) ? Number(s) : undefined;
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
