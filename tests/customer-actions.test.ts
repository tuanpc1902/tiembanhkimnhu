import { describe, it, expect, vi, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { ensureAdmin } from '@/lib/auth/users';
import { resetLoginLimiters } from '@/lib/auth/login';
import { SESSION_COOKIE } from '@/lib/auth/session';
import { saveCategory } from '@/lib/content/categories';
import { saveMenuItem } from '@/lib/content/menu';
import { findCustomerByEmail, getCustomer, resetCustomerLimiters } from '@/lib/customer/accounts';
import { CUSTOMER_COOKIE } from '@/lib/customer/session';
import { listCustomerOrders, resetOrderLimiter } from '@/lib/orders';

const jar = new Map<string, string>();
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (n: string) => (jar.has(n) ? { name: n, value: jar.get(n)! } : undefined),
    set: (n: string, v: string) => void jar.set(n, v),
    delete: (n: string) => void jar.delete(n),
  }),
  headers: async () => new Headers({ 'x-forwarded-for': '203.0.113.9' }),
}));
vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

import { signInAction } from '@/app/[locale]/login/actions';
import { registerAction } from '@/app/[locale]/register/actions';
import { changePasswordAction, deleteAccountAction, saveProfileAction, signOutAction, toggleFavouriteAction } from '@/app/[locale]/account/actions';
import { placeOrderAction } from '@/app/[locale]/basket/actions';

const form = (entries: Record<string, string>): FormData => {
  const f = new FormData();
  for (const [k, v] of Object.entries(entries)) f.set(k, v);
  return f;
};
const signUp = (over: Record<string, string> = {}) =>
  registerAction(undefined, form({ locale: 'vi', name: 'Chị Lan', email: 'lan@example.com', phone: '', password: 'mat-khau-dai-1', ...over }));

let item: number;

beforeEach(async () => {
  resetDbForTests();
  jar.clear();
  resetLoginLimiters();
  resetCustomerLimiters();
  resetOrderLimiter();
  await ensureAdmin('owner@example.com', 'owner-password-1');
  const cat = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: { vi: { name: 'Bánh' }, en: { name: '' } } });
  item = saveMenuItem({ categoryId: cat, price: 135000, image: null, isAvailable: true, isFeatured: false, text: { vi: { name: 'Tiramisu', description: '' }, en: { name: '', description: '' } } });
});

describe('signInAction', () => {
  it('sends the admin to /admin with an admin cookie, from the same form shoppers use', async () => {
    await expect(signInAction(undefined, form({ locale: 'vi', email: 'Owner@Example.com', password: 'owner-password-1' }))).rejects.toThrow('NEXT_REDIRECT:/admin');
    expect(jar.has(SESSION_COOKIE)).toBe(true);
    expect(jar.has(CUSTOMER_COOKIE)).toBe(false);
  });

  it('signs a shopper in and returns them to where they were, but only to a path on this site', async () => {
    await signUp().catch(() => {});
    jar.clear();
    await expect(signInAction(undefined, form({ locale: 'vi', email: 'lan@example.com', password: 'mat-khau-dai-1', next: '/vi/basket' }))).rejects.toThrow('NEXT_REDIRECT:/vi/basket');
    expect(jar.has(CUSTOMER_COOKIE)).toBe(true);
    expect(jar.has(SESSION_COOKIE)).toBe(false);
    jar.clear();
    await expect(signInAction(undefined, form({ locale: 'en', email: 'lan@example.com', password: 'mat-khau-dai-1', next: 'https://evil.example' }))).rejects.toThrow('NEXT_REDIRECT:/en/account');
  });

  it('answers a wrong password in the visitor language without saying which part was wrong', async () => {
    const vi_ = await signInAction(undefined, form({ locale: 'vi', email: 'owner@example.com', password: 'wrong-password-1' }));
    expect(vi_?.error).toMatch(/Email hoặc mật khẩu không đúng/);
    const en = await signInAction(undefined, form({ locale: 'en', email: 'nobody@example.com', password: 'wrong-password-1' }));
    expect(en?.error).toMatch(/Wrong email or password/);
    expect(jar.size).toBe(0);
  });
});

describe('registerAction', () => {
  it('creates the account, signs it in and continues to the account page', async () => {
    await expect(signUp()).rejects.toThrow('NEXT_REDIRECT:/vi/account');
    expect(findCustomerByEmail('lan@example.com')).toBeDefined();
    expect(jar.has(CUSTOMER_COOKIE)).toBe(true);
  });

  it('reports problems in the visitor language and creates nothing', async () => {
    expect((await signUp({ password: 'short' }))?.error).toMatch(/10 ký tự/);
    expect((await signUp({ locale: 'en', email: 'not-an-email' }))?.error).toMatch(/email/i);
    expect((await signUp({ email: 'owner@example.com' }))?.error).toMatch(/đã được dùng/);
    expect(findCustomerByEmail('lan@example.com')).toBeUndefined();
    expect(jar.size).toBe(0);
  });
});

describe('account actions need a signed-in shopper', () => {
  it('redirect anonymous callers to sign-in', async () => {
    await expect(saveProfileAction(undefined, form({ locale: 'vi', name: 'A' }))).rejects.toThrow('NEXT_REDIRECT:/vi/login');
    await expect(changePasswordAction(undefined, form({ locale: 'en', current: 'a', next: 'b' }))).rejects.toThrow('NEXT_REDIRECT:/en/login');
    await expect(deleteAccountAction(form({ locale: 'vi' }))).rejects.toThrow('NEXT_REDIRECT:/vi/login');
    expect(await toggleFavouriteAction(item)).toBeNull();
  });

  it('save the profile, change the password, toggle favourites, sign out and delete the account', async () => {
    await signUp().catch(() => {});
    const id = findCustomerByEmail('lan@example.com')!.id;

    expect(await saveProfileAction(undefined, form({ locale: 'vi', name: 'Lan Nguyễn', phone: '0344777818', address: 'Tây Ninh' }))).toMatchObject({ ok: true });
    expect(getCustomer(id)).toMatchObject({ name: 'Lan Nguyễn', phone: '0344777818', address: 'Tây Ninh' });
    expect((await saveProfileAction(undefined, form({ locale: 'vi', name: '', phone: '', address: '' })))?.error).toMatch(/tên/i);

    expect((await changePasswordAction(undefined, form({ locale: 'vi', current: 'sai-mat-khau', next: 'mat-khau-moi-22' })))?.error).toMatch(/không đúng/);
    expect(await changePasswordAction(undefined, form({ locale: 'vi', current: 'mat-khau-dai-1', next: 'mat-khau-moi-22' }))).toMatchObject({ ok: true });

    expect(await toggleFavouriteAction(item)).toBe(true);
    expect(await toggleFavouriteAction(item)).toBe(false);
    expect(await toggleFavouriteAction(99999)).toBeNull();

    await expect(signOutAction(form({ locale: 'vi' }))).rejects.toThrow('NEXT_REDIRECT:/vi');
    expect(jar.has(CUSTOMER_COOKIE)).toBe(false);

    await signInAction(undefined, form({ locale: 'vi', email: 'lan@example.com', password: 'mat-khau-moi-22' })).catch(() => {});
    await expect(deleteAccountAction(form({ locale: 'vi' }))).rejects.toThrow('NEXT_REDIRECT:/vi');
    expect(getCustomer(id)).toBeUndefined();
    expect(jar.has(CUSTOMER_COOKIE)).toBe(false);
  });
});

describe('placeOrderAction', () => {
  const payload = (over: Record<string, unknown> = {}) => ({
    locale: 'vi', name: 'Chị Lan', phone: '0912345678', address: 'Tây Ninh', note: '', lines: [{ id: item, qty: 2 }], ...over,
  });

  it('takes an order from a guest without any sign-in', async () => {
    const r = await placeOrderAction(payload());
    expect(r).toMatchObject({ ok: true, total: 270000, signedIn: false });
    expect(r.ok && r.code).toMatch(/^KN-\d{6}$/);
  });

  it('attaches the order to the signed-in shopper', async () => {
    await signUp().catch(() => {});
    const r = await placeOrderAction(payload());
    expect(r).toMatchObject({ ok: true, signedIn: true });
    expect(listCustomerOrders(findCustomerByEmail('lan@example.com')!.id)).toHaveLength(1);
  });

  it('ignores a price sent by the browser and survives garbage payloads', async () => {
    const cheap = await placeOrderAction(payload({ lines: [{ id: item, qty: 1, price: 1 }] }));
    expect(cheap).toMatchObject({ ok: true, total: 135000 });
    for (const bad of [null, undefined, 'x', 42, [], {}, payload({ lines: 'nope' }), payload({ lines: [null, 5, { id: 'a', qty: 'b' }] }), payload({ name: 5 }), payload({ locale: 'zz', phone: 'abc' })]) {
      const r = await placeOrderAction(bad);
      expect(r.ok).toBe(false);
      expect(r.ok === false && typeof r.error).toBe('string');
    }
  });

  it('explains problems in the visitor language', async () => {
    expect(await placeOrderAction(payload({ phone: '' }))).toMatchObject({ ok: false, error: expect.stringMatching(/số điện thoại/i) });
    expect(await placeOrderAction(payload({ locale: 'en', phone: '' }))).toMatchObject({ ok: false, error: expect.stringMatching(/phone number/i) });
    expect(await placeOrderAction(payload({ lines: [{ id: 99999, qty: 1 }] }))).toMatchObject({ ok: false, error: expect.stringMatching(/không còn bán/) });
  });
});
