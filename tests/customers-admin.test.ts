import { describe, it, expect, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { ValidationError } from '@/lib/content/translations';
import { saveCategory } from '@/lib/content/categories';
import { saveMenuItem } from '@/lib/content/menu';
import { ensureAdmin } from '@/lib/auth/users';
import { attemptSignIn, resetLoginLimiters } from '@/lib/auth/login';
import { registerCustomer, resetCustomerLimiters, getCustomer } from '@/lib/customer/accounts';
import { countCustomers, listCustomersAdmin, setCustomerPasswordByAdmin } from '@/lib/customer/admin';
import { createCustomerSession, validateCustomerSession } from '@/lib/customer/session';
import { placeOrder, resetOrderLimiter } from '@/lib/orders';

let cake: number;

const signUp = (email: string, name: string, phone = '') => registerCustomer({ email, name, phone, password: 'mat-khau-dai-1' }, 1000, `ip-${email}`);

beforeEach(async () => {
  resetDbForTests();
  resetLoginLimiters();
  resetCustomerLimiters();
  resetOrderLimiter();
  await ensureAdmin('owner@example.com', 'owner-password-1');
  const cat = saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: { vi: { name: 'Bánh' }, en: { name: '' } } });
  cake = saveMenuItem({
    categoryId: cat, price: 100000, image: null, isAvailable: true, isFeatured: false,
    text: { vi: { name: 'Tiramisu', description: '' }, en: { name: '', description: '' } },
  });
});

describe('listCustomersAdmin', () => {
  it('lists shoppers newest first with how many orders each has placed', async () => {
    const lan = await signUp('lan@example.com', 'Chị Lan', '0912345678');
    const minh = await registerCustomer({ email: 'minh@example.com', name: 'Anh Minh', phone: '', password: 'mat-khau-dai-1' }, 5000, 'ip-m');
    placeOrder({ lines: [{ id: cake, qty: 1 }], name: 'Chị Lan', phone: '0912345678', address: '', note: '', locale: 'vi', customerId: lan }, 2000, 'o-1');
    placeOrder({ lines: [{ id: cake, qty: 1 }], name: 'Chị Lan', phone: '0912345678', address: '', note: '', locale: 'vi', customerId: lan }, 3000, 'o-2');
    const rows = listCustomersAdmin();
    expect(rows.map((r) => [r.id, r.orderCount])).toEqual([[minh, 0], [lan, 2]]);
    expect(countCustomers()).toBe(2);
    expect(rows[1]).not.toHaveProperty('passwordHash'); // the list never carries password hashes
  });

  it('searches name, email and phone, ignoring case', async () => {
    await signUp('lan@example.com', 'Chị Lan', '0912345678');
    await signUp('minh@example.com', 'Anh Minh', '0987654321');
    expect(listCustomersAdmin({ q: 'MINH' }).map((r) => r.email)).toEqual(['minh@example.com']);
    expect(listCustomersAdmin({ q: '0912' }).map((r) => r.email)).toEqual(['lan@example.com']);
    expect(listCustomersAdmin({ q: 'chị lan' }).map((r) => r.email)).toEqual(['lan@example.com']);
    expect(listCustomersAdmin({ q: 'nobody' })).toEqual([]);
    expect(countCustomers('MINH')).toBe(1);
  });

  it('treats % and _ in the search box as plain characters', async () => {
    await signUp('lan@example.com', 'Chị Lan');
    expect(listCustomersAdmin({ q: '%' })).toEqual([]);
    expect(listCustomersAdmin({ q: '_' })).toEqual([]);
  });

  it('pages the results', async () => {
    for (let i = 0; i < 5; i++) await registerCustomer({ email: `c${i}@example.com`, name: `C${i}`, phone: '', password: 'mat-khau-dai-1' }, 1000 + i, `ip-${i}`);
    expect(listCustomersAdmin({ limit: 2, offset: 0 }).map((r) => r.name)).toEqual(['C4', 'C3']);
    expect(listCustomersAdmin({ limit: 2, offset: 4 }).map((r) => r.name)).toEqual(['C0']);
  });
});

describe('setCustomerPasswordByAdmin (forgotten password, no e-mail service yet)', () => {
  it('lets the shopper sign in with the new password only, and signs their devices out', async () => {
    const id = await signUp('lan@example.com', 'Chị Lan');
    const { token } = createCustomerSession(id);
    await setCustomerPasswordByAdmin(id, 'mat-khau-moi-2');
    expect(validateCustomerSession(token)).toBeNull();
    expect((await attemptSignIn({ email: 'lan@example.com', password: 'mat-khau-dai-1', ip: '1.1.1.1' })).ok).toBe(false);
    expect((await attemptSignIn({ email: 'lan@example.com', password: 'mat-khau-moi-2', ip: '1.1.1.2' })).ok).toBe(true);
  });

  it('holds the new password to the same rules as any other', async () => {
    const id = await signUp('lan@example.com', 'Chị Lan');
    await expect(setCustomerPasswordByAdmin(id, '1234567')).rejects.toThrow(ValidationError);
    await expect(setCustomerPasswordByAdmin(id, 'x'.repeat(73))).rejects.toThrow(ValidationError);
    expect((await attemptSignIn({ email: 'lan@example.com', password: 'mat-khau-dai-1', ip: '1.1.1.3' })).ok).toBe(true);
  });

  it('refuses a shopper that does not exist', async () => {
    await expect(setCustomerPasswordByAdmin(9999, 'mat-khau-moi-2')).rejects.toThrow(ValidationError);
    expect(getCustomer(9999)).toBeUndefined();
  });
});
