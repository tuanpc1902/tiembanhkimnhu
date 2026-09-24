import { describe, it, expect, vi, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { listMessages } from '@/lib/content/messages';

let ip = '203.0.113.7';
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ 'x-forwarded-for': `${ip}, 10.0.0.1` }),
}));

import { submitContactAction } from '@/app/[locale]/contact/actions';
import { contactLimiter } from '@/lib/contact-limiter';

const form = (over: Record<string, string> = {}): FormData => {
  const f = new FormData();
  const base: Record<string, string> = { locale: 'vi', name: 'Lan', phone: '0344777818', email: '', message: 'Mình muốn hỏi giá bánh kem.', website: '', ...over };
  for (const [k, v] of Object.entries(base)) f.set(k, v);
  return f;
};

beforeEach(() => {
  resetDbForTests();
  ip = '203.0.113.7';
  contactLimiter.reset(ip);
});

describe('submitContactAction', () => {
  it('stores the message and thanks the visitor in their language', async () => {
    const vi_ = await submitContactAction(undefined, form());
    expect(vi_).toMatchObject({ ok: true });
    expect(vi_?.message).toMatch(/Cảm ơn/);
    const en = await submitContactAction(undefined, form({ locale: 'en', name: 'Ann' }));
    expect(en?.message).toMatch(/Thank you/);
    expect(listMessages().map((m) => [m.name, m.locale]).sort()).toEqual([['Ann', 'en'], ['Lan', 'vi']]);
  });

  it('pretends to succeed but stores nothing when the hidden honeypot field is filled', async () => {
    const r = await submitContactAction(undefined, form({ website: 'http://spam.example' }));
    expect(r).toMatchObject({ ok: true });
    expect(listMessages()).toHaveLength(0);
  });

  it('answers validation problems in the visitor language', async () => {
    expect((await submitContactAction(undefined, form({ name: '' })))?.error).toMatch(/tên/i);
    expect((await submitContactAction(undefined, form({ locale: 'en', name: '' })))?.error).toMatch(/name/i);
    expect((await submitContactAction(undefined, form({ phone: '', email: '' })))?.error).toBeTruthy();
    expect((await submitContactAction(undefined, form({ message: 'hi' })))?.error).toBeTruthy();
    expect(listMessages()).toHaveLength(0);
  });

  it('limits how many messages one address can send per hour, without blocking others', async () => {
    for (let i = 0; i < 5; i++) expect(await submitContactAction(undefined, form())).toMatchObject({ ok: true });
    const blocked = await submitContactAction(undefined, form());
    expect(blocked?.error).toMatch(/nhiều/);
    expect(listMessages()).toHaveLength(5);
    ip = '198.51.100.9';
    contactLimiter.reset(ip);
    expect(await submitContactAction(undefined, form())).toMatchObject({ ok: true });
  });

  it('treats a missing or unknown locale as Vietnamese', async () => {
    expect((await submitContactAction(undefined, form({ locale: 'zz', name: '' })))?.error).toMatch(/tên/i);
  });
});
