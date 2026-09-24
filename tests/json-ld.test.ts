import { describe, it, expect } from 'vitest';
import { jsonLdString } from '@/lib/json-ld';

describe('jsonLdString', () => {
  it('serialises to JSON that cannot close the script tag', () => {
    const out = jsonLdString({ name: '</script><script>alert(1)</script>', ok: true });
    expect(out).not.toContain('<');
    expect(JSON.parse(out)).toEqual({ name: '</script><script>alert(1)</script>', ok: true });
  });

  it('drops undefined values', () => {
    expect(jsonLdString({ a: 1, b: undefined })).toBe('{"a":1}');
  });
});
