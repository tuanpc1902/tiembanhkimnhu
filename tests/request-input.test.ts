import { describe, it, expect } from 'vitest';
import { firstString, intParam, str } from '@/lib/request-input';

describe('request input readers', () => {
  it('firstString takes the first of repeated values and ignores non-strings', () => {
    expect(firstString('a')).toBe('a');
    expect(firstString(['a', 'b'])).toBe('a');
    expect(firstString(undefined)).toBeUndefined();
    expect(firstString([])).toBeUndefined();
  });

  it('intParam accepts only whole non-negative numbers', () => {
    expect(intParam('12')).toBe(12);
    expect(intParam(['7', '9'])).toBe(7);
    for (const bad of [undefined, '', '-1', '1.5', 'abc', '1e3', ' 3']) expect(intParam(bad)).toBeUndefined();
  });

  it('str trims text fields and treats missing fields and files as empty', () => {
    const fd = new FormData();
    fd.set('a', '  hi  ');
    fd.set('f', new File(['x'], 'x.txt'));
    expect(str(fd, 'a')).toBe('hi');
    expect(str(fd, 'f')).toBe('');
    expect(str(fd, 'missing')).toBe('');
  });
});
