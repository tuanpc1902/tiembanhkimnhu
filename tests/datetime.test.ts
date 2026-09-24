import { describe, it, expect } from 'vitest';
import { fromDatetimeLocal, toDatetimeLocal } from '@/lib/datetime';
import { postState } from '@/lib/content/post-state';

describe('datetime-local (Vietnam time, UTC+7)', () => {
  it('reads a form value as Vietnam time', () => {
    expect(fromDatetimeLocal('2026-10-12T09:30')).toBe(Date.UTC(2026, 9, 12, 2, 30));
    expect(fromDatetimeLocal('2026-01-01T00:00')).toBe(Date.UTC(2025, 11, 31, 17, 0));
  });

  it('writes a timestamp back as Vietnam time and round-trips', () => {
    const ms = Date.UTC(2026, 9, 12, 2, 30);
    expect(toDatetimeLocal(ms)).toBe('2026-10-12T09:30');
    expect(fromDatetimeLocal(toDatetimeLocal(ms))).toBe(ms);
    expect(toDatetimeLocal(Date.UTC(2026, 11, 31, 20, 5))).toBe('2027-01-01T03:05');
  });

  it('treats blank as "not given" and refuses anything malformed or impossible', () => {
    expect(fromDatetimeLocal('')).toBeNull();
    expect(fromDatetimeLocal('   ')).toBeNull();
    for (const bad of ['tomorrow', '2026-10-12', '2026-13-01T10:00', '2026-02-30T10:00', '2026-10-12T25:00', '12/10/2026 09:30', '0000-01-01T00:00', '2026-10-12T09:30:00Z']) {
      expect(() => fromDatetimeLocal(bad), bad).toThrow();
    }
  });
});

describe('postState', () => {
  const NOW = Date.UTC(2026, 8, 24);
  it('tells drafts, scheduled posts and live posts apart', () => {
    expect(postState({ status: 'draft', publishedAt: null }, NOW)).toBe('draft');
    expect(postState({ status: 'draft', publishedAt: NOW - 1 }, NOW)).toBe('draft');
    expect(postState({ status: 'published', publishedAt: NOW + 1000 }, NOW)).toBe('scheduled');
    expect(postState({ status: 'published', publishedAt: NOW }, NOW)).toBe('published');
    expect(postState({ status: 'published', publishedAt: NOW - 1000 }, NOW)).toBe('published');
    expect(postState({ status: 'published', publishedAt: null }, NOW)).toBe('draft'); // never visible without a date
  });
});
