import { describe, it, expect, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { ValidationError } from '@/lib/content/translations';
import { ensureAdmin } from '@/lib/auth/users';
import { resetLoginLimiters, attemptSignIn } from '@/lib/auth/login';
import { validateSession } from '@/lib/auth/session';
import {
  changeCustomerPassword, deleteCustomer, getCustomer, registerCustomer, updateCustomerProfile, resetCustomerLimiters, type RegisterInput,
} from '@/lib/customer/accounts';
import { createCustomerSession, deleteCustomerSession, revokeCustomerSessions, validateCustomerSession } from '@/lib/customer/session';

const valid = (over: Partial<RegisterInput> = {}): RegisterInput => ({
  email: 'Lan@Example.com', name: 'Chị Lan', phone: '0912 345 678', password: 'mat-khau-dai-1', ...over,
});
const codeOf = async (input: RegisterInput): Promise<string | undefined> => {
  try {
    await registerCustomer(input);
  } catch (e) {
    expect(e).toBeInstanceOf(ValidationError);
    return (e as ValidationError).code;
  }
  return undefined;
};

beforeEach(async () => {
  resetDbForTests();
  resetLoginLimiters();
  resetCustomerLimiters();
  await ensureAdmin('owner@example.com', 'owner-password-1');
});

describe('registerCustomer', () => {
  it('creates an account with a lowercased email and a hashed password', async () => {
    const id = await registerCustomer(valid(), 1000);
    const c = getCustomer(id)!;
    expect(c).toMatchObject({ email: 'lan@example.com', name: 'Chị Lan', phone: '0912 345 678', address: '', createdAt: 1000 });
    expect(c.passwordHash).not.toContain('mat-khau');
    expect(c.passwordHash.startsWith('$2')).toBe(true);
  });

  it('checks name, email, phone and password, reporting a code the form can translate', async () => {
    expect(await codeOf(valid({ name: '  ' }))).toBe('name');
    expect(await codeOf(valid({ name: 'x'.repeat(101) }))).toBe('name');
    for (const bad of ['', 'nope', 'a@b', 'a b@c.vn']) expect(await codeOf(valid({ email: bad }))).toBe('email');
    expect(await codeOf(valid({ phone: 'abc' }))).toBe('phone');
    expect(await codeOf(valid({ phone: '' }))).toBeUndefined(); // phone is optional
    expect(await codeOf(valid({ email: 'b@example.com', password: 'short' }))).toBe('password');
    expect(await codeOf(valid({ email: 'c@example.com', password: 'x'.repeat(73) }))).toBe('password'); // bcrypt only reads 72 bytes
  });

  it('refuses an address that is already used, by a customer or by the admin, with the same answer', async () => {
    await registerCustomer(valid());
    expect(await codeOf(valid({ email: 'LAN@example.com' }))).toBe('email_taken');
    expect(await codeOf(valid({ email: 'owner@example.com' }))).toBe('email_taken');
  });

  it('limits how many accounts one address can create per hour', async () => {
    for (let i = 0; i < 5; i++) await registerCustomer(valid({ email: `u${i}@example.com` }), Date.now(), '198.51.100.7');
    await expect(registerCustomer(valid({ email: 'u9@example.com' }), Date.now(), '198.51.100.7')).rejects.toMatchObject({ code: 'limited' });
    await expect(registerCustomer(valid({ email: 'u9@example.com' }), Date.now(), '198.51.100.8')).resolves.toBeTypeOf('number');
  });
});

describe('customer sessions', () => {
  it('validate until they expire, and can be deleted or revoked', async () => {
    const id = await registerCustomer(valid());
    const { token } = createCustomerSession(id, 1000);
    expect(validateCustomerSession(token, 2000)).toMatchObject({ customerId: id, email: 'lan@example.com', name: 'Chị Lan' });
    expect(validateCustomerSession(token, Date.now() + 90 * 86_400_000)).toBeNull();
    expect(validateCustomerSession(undefined)).toBeNull();
    expect(validateCustomerSession('garbage')).toBeNull();

    const a = createCustomerSession(id).token;
    const b = createCustomerSession(id).token;
    revokeCustomerSessions(id, a);
    expect(validateCustomerSession(a)).not.toBeNull();
    expect(validateCustomerSession(b)).toBeNull();
    deleteCustomerSession(a);
    expect(validateCustomerSession(a)).toBeNull();
  });

  it('are not admin sessions', async () => {
    const id = await registerCustomer(valid());
    const { token } = createCustomerSession(id);
    expect(validateSession(token)).toBeNull();
  });
});

describe('attemptSignIn', () => {
  it('signs the admin in as admin and a customer as a customer, from the same form', async () => {
    await registerCustomer(valid());
    const admin = await attemptSignIn({ email: 'OWNER@example.com', password: 'owner-password-1', ip: '1.1.1.1' });
    expect(admin).toMatchObject({ ok: true, kind: 'admin' });
    expect(validateSession((admin as { token: string }).token)).toMatchObject({ email: 'owner@example.com' });
    const shopper = await attemptSignIn({ email: 'lan@example.com', password: 'mat-khau-dai-1', ip: '1.1.1.2' });
    expect(shopper).toMatchObject({ ok: true, kind: 'customer' });
    expect(validateCustomerSession((shopper as { token: string }).token)).toMatchObject({ email: 'lan@example.com' });
  });

  it('gives one generic failure for wrong passwords and unknown emails, and rate-limits guessing', async () => {
    await registerCustomer(valid());
    for (const [email, password] of [['lan@example.com', 'wrong-password-1'], ['nobody@example.com', 'whatever-long-1'], ['owner@example.com', 'wrong-password-2']]) {
      expect(await attemptSignIn({ email, password, ip: '2.2.2.2' })).toEqual({ ok: false, reason: 'invalid' });
    }
    for (let i = 0; i < 6; i++) await attemptSignIn({ email: 'lan@example.com', password: 'nope-nope-nope', ip: '3.3.3.3' });
    expect(await attemptSignIn({ email: 'lan@example.com', password: 'mat-khau-dai-1', ip: '3.3.3.3' })).toEqual({ ok: false, reason: 'limited' });
  });
});

describe('profile and password', () => {
  it('saves name, phone and address (validated)', async () => {
    const id = await registerCustomer(valid());
    updateCustomerProfile(id, { name: 'Lan Nguyễn', phone: '0344777818', address: '30A Nguyễn Thái Học, Tây Ninh' });
    expect(getCustomer(id)).toMatchObject({ name: 'Lan Nguyễn', phone: '0344777818', address: '30A Nguyễn Thái Học, Tây Ninh' });
    expect(() => updateCustomerProfile(id, { name: '', phone: '', address: '' })).toThrow(ValidationError);
    expect(() => updateCustomerProfile(id, { name: 'A', phone: 'zzz', address: '' })).toThrow(ValidationError);
    expect(() => updateCustomerProfile(id, { name: 'A', phone: '', address: 'x'.repeat(301) })).toThrow(ValidationError);
  });

  it('changes the password after checking the current one and signs the other devices out', async () => {
    const id = await registerCustomer(valid());
    const here = createCustomerSession(id).token;
    const phone = createCustomerSession(id).token;
    await expect(changeCustomerPassword({ customerId: id, current: 'wrong', next: 'mat-khau-moi-22', keepToken: here })).rejects.toBeInstanceOf(ValidationError);
    await expect(changeCustomerPassword({ customerId: id, current: 'mat-khau-dai-1', next: 'short', keepToken: here })).rejects.toMatchObject({ code: 'password' });
    await changeCustomerPassword({ customerId: id, current: 'mat-khau-dai-1', next: 'mat-khau-moi-22', keepToken: here });
    expect(validateCustomerSession(here)).not.toBeNull();
    expect(validateCustomerSession(phone)).toBeNull();
    expect((await attemptSignIn({ email: 'lan@example.com', password: 'mat-khau-moi-22', ip: '4.4.4.4' })).ok).toBe(true);
  });

  it('deleting the account removes it and its sessions', async () => {
    const id = await registerCustomer(valid());
    const { token } = createCustomerSession(id);
    deleteCustomer(id);
    expect(getCustomer(id)).toBeUndefined();
    expect(validateCustomerSession(token)).toBeNull();
  });
});
