// Small readers for untrusted request input (query strings, form fields), shared by the public site and the admin.

/** Query-string values may be repeated (`?q=a&q=b`); take the first string and ignore anything else. */
export function firstString(value: string | string[] | undefined): string | undefined {
  return typeof value === 'string' ? value : Array.isArray(value) ? value[0] : undefined;
}

/** A non-negative integer from a query-string value, or undefined when it is missing or malformed. */
export function intParam(value: string | string[] | undefined): number | undefined {
  const s = firstString(value);
  return s !== undefined && /^[0-9]+$/.test(s) ? Number(s) : undefined;
}

/** A trimmed text field from a form, or an empty string when it is missing or is a file. */
export function str(fd: FormData, name: string): string {
  const v = fd.get(name);
  return typeof v === 'string' ? v.trim() : '';
}
