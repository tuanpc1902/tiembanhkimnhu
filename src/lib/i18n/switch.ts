import type { Locale } from './locales';

/** The same page in another language: swaps the `/vi` or `/en` prefix and keeps the path and the query string. */
export function localeSwitchHref(pathname: string, search: string, target: Locale): string {
  const rest = pathname.replace(/^\/(vi|en)(?=\/|$)/, '').replace(/\/+$/, '');
  const query = search.replace(/^\?/, '');
  return `/${target}${rest}${query ? `?${query}` : ''}`;
}
