import { ValidationError } from '@/lib/content/translations';

// Vietnam has no daylight saving time, so a fixed UTC+7 offset is exact.
const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const FORMAT = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

/** Value for `<input type="datetime-local">`, in Vietnam time. */
export function toDatetimeLocal(ms: number): string {
  return new Date(ms + VN_OFFSET_MS).toISOString().slice(0, 16);
}

/** Reads a `datetime-local` value as Vietnam time. Blank means "not given"; anything else invalid throws. */
export function fromDatetimeLocal(value: string): number | null {
  const v = value.trim();
  if (v === '') return null;
  const m = FORMAT.exec(v);
  if (!m) throw new ValidationError('Ngày giờ không hợp lệ.');
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  const utc = Date.UTC(y, mo - 1, d, h, mi);
  const back = new Date(utc);
  // Date.UTC rolls impossible dates over (30 Feb -> 2 Mar): reject them instead.
  if (y < 1970 || back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d || h > 23 || mi > 59) {
    throw new ValidationError('Ngày giờ không hợp lệ.');
  }
  return utc - VN_OFFSET_MS;
}
