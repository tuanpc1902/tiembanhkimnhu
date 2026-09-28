'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { BASKET_STORAGE_KEY, addLine, mergeLines, parseBasket, removeLine, setQty, type BasketLine } from '@/lib/basket';

const listeners = new Set<() => void>();
const EMPTY: BasketLine[] = [];
let cache: { raw: string | null; lines: BasketLine[] } = { raw: null, lines: EMPTY };

function readRaw(): string | null {
  try {
    return localStorage.getItem(BASKET_STORAGE_KEY);
  } catch {
    return null; // private mode or blocked storage: behave as an empty basket
  }
}

function snapshot(): BasketLine[] {
  const raw = readRaw();
  if (raw !== cache.raw) cache = { raw, lines: raw ? parseBasket(raw) : EMPTY };
  return cache.lines;
}

function write(lines: BasketLine[]) {
  try {
    localStorage.setItem(BASKET_STORAGE_KEY, JSON.stringify(lines));
  } catch {
    /* storage unavailable: the change simply is not kept */
  }
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === BASKET_STORAGE_KEY || e.key === null) cb();
  };
  window.addEventListener('storage', onStorage); // another tab changed the basket
  return () => {
    listeners.delete(cb);
    window.removeEventListener('storage', onStorage);
  };
}

/** The visitor's order basket, kept in localStorage and shared between components and tabs. */
export function useBasket() {
  const lines = useSyncExternalStore(subscribe, snapshot, () => EMPTY);
  return {
    lines,
    add: useCallback((item: Omit<BasketLine, 'qty'>) => write(addLine(snapshot(), item)), []),
    addMany: useCallback((extra: BasketLine[]) => write(mergeLines(snapshot(), extra)), []),
    setQty: useCallback((id: number, qty: number) => write(setQty(snapshot(), id, qty)), []),
    remove: useCallback((id: number) => write(removeLine(snapshot(), id)), []),
    clear: useCallback(() => write([]), []),
  };
}
