import { describe, it, expect } from 'vitest';
import { absoluteUrl, facebookShareUrl } from '@/lib/share';

describe('share links', () => {
  it('builds absolute URLs from the site URL without doubling slashes', () => {
    expect(absoluteUrl('https://tiembanhkimnhu.com/', '/vi/news/x')).toBe('https://tiembanhkimnhu.com/vi/news/x');
    expect(absoluteUrl('https://tiembanhkimnhu.com', 'vi/news/x')).toBe('https://tiembanhkimnhu.com/vi/news/x');
  });

  it('encodes the page URL for the Facebook sharer', () => {
    expect(facebookShareUrl('https://a.vn/vi/news/x?y=1&z=2')).toBe(
      'https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Fa.vn%2Fvi%2Fnews%2Fx%3Fy%3D1%26z%3D2',
    );
  });
});
