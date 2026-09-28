'use client';

import { useSyncExternalStore } from 'react';
import { THEME_STORAGE_KEY } from '@/lib/theme-script';

type Theme = 'light' | 'dark';

// No listeners fire on their own: the only way this value ever changes is our own toggle() call below, which
// notifies them itself. Modelled on useBasket's store, for the same reason: a browser-only value that several
// components could read, read through useSyncExternalStore so hydration never mismatches the server's guess.
const listeners = new Set<() => void>();

function snapshot(): Theme {
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}
// The server has no theme (no cookie is sent for it on purpose - see theme-script.ts): render as "light" until the
// inline head script and this hook agree on the client, right after mount.
const serverSnapshot = (): Theme => 'light';

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

function setTheme(next: Theme): void {
  document.documentElement.setAttribute('data-theme', next);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    /* private mode or blocked storage: the choice just does not survive a reload */
  }
  listeners.forEach((l) => l());
}

/**
 * Flips `<html data-theme>` between "light" and "dark" and remembers the choice. The inline head script (see
 * theme-script.ts) already resolves the starting theme before the page paints, so there is no flash of the wrong
 * theme; this button only ever reads and flips that attribute afterwards.
 */
export function ThemeToggle({ labels, className = '' }: { labels: { switchToLight: string; switchToDark: string }; className?: string }) {
  const theme = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const isDark = theme === 'dark';
  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      aria-label={isDark ? labels.switchToLight : labels.switchToDark}
      title={isDark ? labels.switchToLight : labels.switchToDark}
      aria-pressed={isDark}
      className={className}
    >
      <span aria-hidden className="block leading-none">
        {isDark ? '☀️' : '🌙'}
      </span>
    </button>
  );
}
