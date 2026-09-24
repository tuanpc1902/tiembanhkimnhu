import { describe, it, expect } from 'vitest';
import { parseHighlights, splitLines } from '@/lib/content/text-lines';

describe('text lines', () => {
  it('splits into trimmed non-empty lines (CRLF safe)', () => {
    expect(splitLines(' Grab \r\n\r\nVill\n  \nRyo')).toEqual(['Grab', 'Vill', 'Ryo']);
    expect(splitLines('')).toEqual([]);
  });

  it('parses "Title|text" highlights; a line without a bar becomes a title only', () => {
    expect(parseHighlights('Công suất|10.000 bánh\nAn toàn\nA | b | c')).toEqual([
      { title: 'Công suất', text: '10.000 bánh' },
      { title: 'An toàn', text: '' },
      { title: 'A', text: 'b | c' },
    ]);
  });

  it('drops lines with an empty title', () => {
    expect(parseHighlights('|orphan text\nok|fine')).toEqual([{ title: 'ok', text: 'fine' }]);
  });
});
