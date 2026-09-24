import { describe, it, expect } from 'vitest';
import { ValidationError } from '@/lib/content/translations';
import { str, optionalInt, bool, money, translations, parseIds, fileBytes, filesBytes } from '@/lib/admin/form';

const fd = (entries: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) f.set(k, v);
  return f;
};

describe('admin form helpers', () => {
  it('str trims and defaults to empty', () => {
    expect(str(fd({ a: '  x ' }), 'a')).toBe('x');
    expect(str(fd({}), 'a')).toBe('');
  });

  it('optionalInt returns null for blank and NaN-safe numbers', () => {
    expect(optionalInt(fd({ a: '' }), 'a')).toBeNull();
    expect(optionalInt(fd({}), 'a')).toBeNull();
    expect(optionalInt(fd({ a: '7' }), 'a')).toBe(7);
    expect(optionalInt(fd({ a: 'abc' }), 'a')).toBeNull();
  });

  it('bool reads checkbox values', () => {
    expect(bool(fd({ a: 'on' }), 'a')).toBe(true);
    expect(bool(fd({}), 'a')).toBe(false);
  });

  it('money strips thousand separators and rejects non-digits', () => {
    expect(money(fd({ p: '28.000' }), 'p')).toBe(28000);
    expect(money(fd({ p: '1,350,000 ' }), 'p')).toBe(1350000);
    expect(money(fd({ p: '0' }), 'p')).toBe(0);
    expect(money(fd({ p: '12abc' }), 'p')).toBeNaN();
    expect(money(fd({ p: '-5' }), 'p')).toBeNaN();
    expect(money(fd({}), 'p')).toBeNaN();
  });

  it('translations reads <field>_<locale> pairs', () => {
    const t = translations(fd({ name_vi: ' Bánh ', name_en: 'Cake', description_vi: 'x' }), ['name', 'description'] as const);
    expect(t).toEqual({ vi: { name: 'Bánh', description: 'x' }, en: { name: 'Cake', description: '' } });
  });

  it('parseIds accepts only arrays of positive integers', () => {
    expect(parseIds([3, 1, 2])).toEqual([3, 1, 2]);
    for (const bad of [null, 'x', [1, 'a'], [0], [-1], [1.5], [[1]]]) expect(() => parseIds(bad)).toThrow(ValidationError);
  });

  it('fileBytes ignores empty file inputs', async () => {
    const f = new FormData();
    f.set('image', new File([], ''));
    expect(await fileBytes(f, 'image')).toBeNull();
    f.set('image', new File([new Uint8Array([1, 2, 3])], 'a.png'));
    expect(Array.from((await fileBytes(f, 'image'))!)).toEqual([1, 2, 3]);
    const many = new FormData();
    many.append('files', new File([new Uint8Array([1])], 'a'));
    many.append('files', new File([], ''));
    many.append('files', new File([new Uint8Array([2])], 'b'));
    expect((await filesBytes(many, 'files')).length).toBe(2);
  });
});
