const BACKSLASH = String.fromCharCode(92);

/** Where to send someone after signing in: only a path on this site (never another origin), otherwise the fallback. */
export function safeNext(next: string | undefined | null, fallback: string): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes(BACKSLASH) || /[\x00-\x1f]/.test(next)) return fallback;
  return next;
}
