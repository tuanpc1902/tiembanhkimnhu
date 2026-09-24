/** Helpers for settings that the admin edits as one-item-per-line text. */
export function splitLines(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
}

export type Highlight = { title: string; text: string };

/** "Title|text" per line; only the first bar separates, and lines without a title are dropped. */
export function parseHighlights(value: string): Highlight[] {
  const out: Highlight[] = [];
  for (const line of splitLines(value)) {
    const i = line.indexOf('|');
    const title = (i === -1 ? line : line.slice(0, i)).trim();
    const text = i === -1 ? '' : line.slice(i + 1).trim();
    if (title) out.push({ title, text });
  }
  return out;
}
