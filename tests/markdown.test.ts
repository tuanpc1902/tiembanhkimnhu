import { describe, it, expect } from 'vitest';
import { renderMarkdown } from '@/lib/markdown';

describe('renderMarkdown', () => {
  it('renders basic formatting', () => {
    const html = renderMarkdown('## Tiêu đề\n\n**đậm** và *nghiêng*\n\n- một\n- hai');
    expect(html).toContain('<h2>Tiêu đề</h2>');
    expect(html).toContain('<strong>đậm</strong>');
    expect(html).toContain('<li>hai</li>');
  });

  it('strips script tags and inline handlers', () => {
    const html = renderMarkdown('hi <script>alert(1)</script> <img src="/uploads/x.webp" onerror="alert(2)">');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('onerror');
    expect(html).toContain('<img src="/uploads/x.webp"');
  });

  it('lazy-loads and async-decodes images so a post with hundreds of photos stays light', () => {
    const html = renderMarkdown('![a](/uploads/x.webp)');
    expect(html).toContain('loading="lazy"');
    expect(html).toContain('decoding="async"');
  });

  it('drops javascript: links but keeps http and tel links', () => {
    expect(renderMarkdown('[x](javascript:alert(1))')).not.toContain('javascript:');
    expect(renderMarkdown('[x](https://example.com)')).toContain('href="https://example.com"');
    expect(renderMarkdown('[x](tel:0344777818)')).toContain('href="tel:0344777818"');
  });

  it('adds rel="noopener noreferrer" to links', () => {
    expect(renderMarkdown('[x](https://example.com)')).toContain('rel="noopener noreferrer"');
  });
});
