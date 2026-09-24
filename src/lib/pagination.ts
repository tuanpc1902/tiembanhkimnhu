export function pageCount(total: number, perPage: number): number {
  return Math.max(1, Math.ceil(total / perPage));
}

/** The requested page from a query-string value: page 1 unless it is a positive integer, never past the last page. */
export function pageParam(value: string | string[] | undefined, pages: number): number {
  const s = typeof value === 'string' ? value : Array.isArray(value) ? value[0] : undefined;
  if (s === undefined || !/^[1-9]\d{0,6}$/.test(s)) return 1;
  return Math.min(Number(s), pages);
}

/** Page numbers to render: all of them when few, else first, last and the neighbours of the current page with gaps. */
export function pageItems(current: number, pages: number): Array<number | 'gap'> {
  if (pages <= 5) return Array.from({ length: pages }, (_, i) => i + 1);
  const wanted = new Set([1, pages, current - 1, current, current + 1].filter((n) => n >= 1 && n <= pages));
  // Near an edge, show one more neighbour so the row does not jump in width.
  if (current <= 2) [2, 3].forEach((n) => wanted.add(n));
  if (current >= pages - 1) [pages - 2, pages - 1].forEach((n) => wanted.add(n));
  const sorted = [...wanted].sort((a, b) => a - b);
  const out: Array<number | 'gap'> = [];
  sorted.forEach((n, i) => {
    if (i > 0 && n - sorted[i - 1] > 1) out.push('gap');
    out.push(n);
  });
  return out;
}
