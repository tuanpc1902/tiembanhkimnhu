/**
 * Runs before the page paints (see the `<head><script>` in both root layouts) so there is no flash of the wrong
 * theme: it resolves the theme once (saved choice, else the OS preference) and writes it to `<html data-theme>`.
 * `ThemeToggle` only ever reads and flips that attribute afterwards; this string is the only place the initial
 * choice is computed.
 */
export const THEME_STORAGE_KEY = 'kn-theme';

export const THEME_INIT_SCRIPT = `(function(){try{var k='${THEME_STORAGE_KEY}';var s=localStorage.getItem(k);var d=(s==='light'||s==='dark')?s:(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');document.documentElement.setAttribute('data-theme',d);}catch(e){}})();`;
