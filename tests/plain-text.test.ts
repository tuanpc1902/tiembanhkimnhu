import { describe, it, expect } from 'vitest';
import { metaDescription, plainText } from '@/lib/content/plain-text';

describe('plainText', () => {
  it('strips Markdown syntax, links and images but keeps the words', () => {
    expect(plainText('## Tiêu đề\n\nXin **chào** [liên kết](https://x.vn) ![ảnh](/a.webp)\n\n- một\n- hai')).toBe('Tiêu đề Xin chào liên kết một hai');
  });
  it('collapses whitespace and handles empty input', () => {
    expect(plainText('  a \n\n\n b  ')).toBe('a b');
    expect(plainText('')).toBe('');
  });
});

describe('metaDescription', () => {
  it('returns short text unchanged and cuts long text at a word boundary with an ellipsis', () => {
    expect(metaDescription('Bánh kem ngon')).toBe('Bánh kem ngon');
    const long = 'từ '.repeat(100).trim();
    const out = metaDescription(long, 60) ?? '';
    expect(out.length).toBeLessThanOrEqual(60);
    expect(out.endsWith('…')).toBe(true);
    expect(out).not.toMatch(/\s…$/);
  });
  it('returns undefined when there is nothing to say', () => {
    expect(metaDescription('   ')).toBeUndefined();
  });
});
