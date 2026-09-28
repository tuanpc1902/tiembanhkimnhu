import { describe, it, expect, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { ValidationError } from '@/lib/content/translations';
import { countUnreadMessages, deleteMessage, listMessages, markMessageRead, saveMessage, type MessageInput } from '@/lib/content/messages';

const NOW = Date.UTC(2026, 8, 24, 12);
const valid = (over: Partial<MessageInput> = {}): MessageInput => ({
  name: 'Lan', phone: '0344 777 818', email: '', message: 'Mình muốn đặt bánh kem sinh nhật cho bé.', locale: 'vi', ...over,
});
const codeOf = (input: MessageInput): string | undefined => {
  try {
    saveMessage(input, NOW);
  } catch (e) {
    expect(e).toBeInstanceOf(ValidationError);
    return (e as ValidationError).code;
  }
  return undefined;
};

beforeEach(() => resetDbForTests());

describe('contact messages', () => {
  it('stores a trimmed message, unread, with the visitor language and time', () => {
    const id = saveMessage(valid({ name: '  Lan  ', message: '  Xin chào tiệm, cho mình hỏi giá.  ' }), NOW);
    expect(listMessages()).toEqual([
      { id, name: 'Lan', phone: '0344 777 818', email: '', message: 'Xin chào tiệm, cho mình hỏi giá.', locale: 'vi', createdAt: NOW, isRead: false },
    ]);
  });

  it('needs a name, a way to reach the visitor, and a real message', () => {
    expect(codeOf(valid({ name: '   ' }))).toBe('name');
    expect(codeOf(valid({ name: 'x'.repeat(101) }))).toBe('name');
    expect(codeOf(valid({ phone: '', email: '' }))).toBe('contact');
    expect(codeOf(valid({ message: 'hi' }))).toBe('message');
    expect(codeOf(valid({ message: 'x'.repeat(2001) }))).toBe('message');
  });

  it('checks phone and email formats but accepts either one alone', () => {
    expect(codeOf(valid({ phone: 'abc' }))).toBe('phone');
    expect(codeOf(valid({ phone: '', email: 'not-an-email' }))).toBe('email');
    expect(codeOf(valid({ phone: '', email: 'lan@example.com' }))).toBeUndefined();
    expect(codeOf(valid({ phone: '+84 344 777 818', email: '' }))).toBeUndefined();
  });

  it('falls back to Vietnamese for an unknown language', () => {
    saveMessage(valid({ locale: 'xx' }), NOW);
    expect(listMessages()[0].locale).toBe('vi');
  });

  it('lists unread first, then newest first; counts, marks and deletes', () => {
    const a = saveMessage(valid({ name: 'A' }), NOW);
    const b = saveMessage(valid({ name: 'B' }), NOW + 1000);
    const c = saveMessage(valid({ name: 'C' }), NOW + 2000);
    markMessageRead(b, true);
    expect(listMessages().map((m) => m.name)).toEqual(['C', 'A', 'B']);
    expect(countUnreadMessages()).toBe(2);
    markMessageRead(b, false);
    expect(countUnreadMessages()).toBe(3);
    deleteMessage(a);
    expect(listMessages().map((m) => m.id)).toEqual([c, b]);
    expect(() => deleteMessage(999)).not.toThrow();
  });

  it('pages the list', () => {
    for (let i = 0; i < 5; i++) saveMessage(valid({ name: `N${i}` }), NOW + i);
    expect(listMessages({ limit: 2, offset: 0 }).map((m) => m.name)).toEqual(['N4', 'N3']);
    expect(listMessages({ limit: 2, offset: 4 }).map((m) => m.name)).toEqual(['N0']);
  });
});
