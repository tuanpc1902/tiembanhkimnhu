/** Markdown → plain text (for meta descriptions and excerpts): drops syntax, links keep their text, images vanish. */
export function plainText(markdown: string): string {
  return markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+[.)])\s+/gm, '')
    .replace(/[*_`~]+/g, '')
    .replace(/[\x5c](.)/g, '$1') // a Markdown backslash escape: keep the escaped character
    .replace(/\s+/g, ' ')
    .trim();
}

/** A search-result-sized description (default 155 characters) cut at a word boundary, or undefined when empty. */
export function metaDescription(text: string, max = 155): string | undefined {
  const t = plainText(text);
  if (!t) return undefined;
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const atWord = cut.replace(/\s+\S*$/, '');
  return `${(atWord || cut).trimEnd()}…`;
}
