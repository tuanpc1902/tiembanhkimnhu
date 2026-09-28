import { describe, it, expect } from 'vitest';
import { pageCount, pageItems, pageParam } from '@/lib/pagination';

describe('pagination', () => {
  it('counts pages, never fewer than one', () => {
    expect(pageCount(0, 12)).toBe(1);
    expect(pageCount(12, 12)).toBe(1);
    expect(pageCount(13, 12)).toBe(2);
    expect(pageCount(232, 12)).toBe(20);
  });

  it('reads ?page= defensively and clamps it into range', () => {
    expect(pageParam(undefined, 5)).toBe(1);
    expect(pageParam('3', 5)).toBe(3);
    expect(pageParam(['2', '4'], 5)).toBe(2);
    expect(pageParam('99', 5)).toBe(5);
    for (const bad of ['0', '-1', 'abc', '1.5', '', '2e1']) expect(pageParam(bad, 5)).toBe(1);
  });

  it('shows every page when there are few, otherwise first, last and a window with gaps', () => {
    expect(pageItems(1, 1)).toEqual([1]);
    expect(pageItems(2, 5)).toEqual([1, 2, 3, 4, 5]);
    expect(pageItems(1, 20)).toEqual([1, 2, 3, 'gap', 20]);
    expect(pageItems(10, 20)).toEqual([1, 'gap', 9, 10, 11, 'gap', 20]);
    expect(pageItems(20, 20)).toEqual([1, 'gap', 18, 19, 20]);
    expect(pageItems(3, 8)).toEqual([1, 2, 3, 4, 'gap', 8]);
  });
});
