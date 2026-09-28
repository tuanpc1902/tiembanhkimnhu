const ESCAPED_LT = `${String.fromCharCode(92)}u003c`; // the six characters: backslash, u, 0, 0, 3, c

/** JSON for an inline `<script type="application/ld+json">`: "<" is escaped so page text cannot end the script early. */
export function jsonLdString(data: unknown): string {
  return JSON.stringify(data).replace(/</g, ESCAPED_LT);
}
