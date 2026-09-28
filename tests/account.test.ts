import { describe, it, expect, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { ValidationError } from '@/lib/content/translations';
import { createRateLimiter } from '@/lib/auth/rate-limit';
import { createSession, validateSession } from '@/lib/auth/session';
import { ensureAdmin, findAdminByEmail } from '@/lib/auth/users';
import { attemptLogin, resetLoginLimiters } from '@/lib/auth/login';
import { changeEmail, changePassword, resetAccountLimiter } from '@/lib/auth/account';
import { revokeSessions } from '@/lib/auth/session';

let userId: number;

beforeEach(async () => {
  resetDbForTests();
  resetLoginLimiters();
  resetAccountLimiter();
  await ensureAdmin('owner@example.com', 'first-password-1');
  userId = findAdminByEmail('owner@example.com')!.id;
});

describe('changePassword', () => {
  it('changes the password, keeps the current session and signs every other device out', async () => {
    const here = createSession(userId).token;
    const phone = createSession(userId).token;
    await changePassword({ userId, current: 'first-password-1', next: 'second-password-2', keepToken: here });
    expect(validateSession(here)).not.toBeNull();
    expect(validateSession(phone)).toBeNull();
    expect((await attemptLogin({ email: 'owner@example.com', password: 'second-password-2', ip: '1.1.1.1' })).ok).toBe(true);
    expect((await attemptLogin({ email: 'owner@example.com', password: 'first-password-1', ip: '1.1.1.2' })).ok).toBe(false);
  });

  it('rejects a wrong current password, a short new one and an unchanged one', async () => {
    await expect(changePassword({ userId, current: 'nope', next: 'second-password-2' })).rejects.toThrow(ValidationError);
    await expect(changePassword({ userId, current: 'first-password-1', next: 'short' })).rejects.toThrow(/8/);
    await expect(changePassword({ userId, current: 'first-password-1', next: 'first-password-1' })).rejects.toThrow(ValidationError);
    expect((await attemptLogin({ email: 'owner@example.com', password: 'first-password-1', ip: '2.2.2.2' })).ok).toBe(true);
  });

  it('needs at least 8 characters: 7 is refused, exactly 8 is accepted', async () => {
    await expect(changePassword({ userId, current: 'first-password-1', next: '1234567' })).rejects.toThrow(/8/);
    await expect(changePassword({ userId, current: 'first-password-1', next: '12345678' })).resolves.toBeUndefined();
  });

  it('does not count typos in the new password against the wrong-password limit', async () => {
    for (let i = 0; i < 6; i++) {
      await expect(changePassword({ userId, current: 'first-password-1', next: 'short' })).rejects.toThrow(/8/);
    }
    await expect(changePassword({ userId, current: 'first-password-1', next: 'second-password-2' })).resolves.toBeUndefined();
  });

  it('rate-limits wrong current passwords', async () => {
    for (let i = 0; i < 5; i++) {
      await expect(changePassword({ userId, current: 'wrong', next: 'second-password-2' })).rejects.toThrow(ValidationError);
    }
    await expect(changePassword({ userId, current: 'first-password-1', next: 'second-password-2' })).rejects.toThrow(/Quá nhiều/);
  });
});

describe('changeEmail', () => {
  it('changes the sign-in email after checking the password, keeping every session', async () => {
    const t = createSession(userId).token;
    await changeEmail({ userId, current: 'first-password-1', email: '  New.Owner@Example.com ' });
    expect(findAdminByEmail('new.owner@example.com')?.id).toBe(userId);
    expect(findAdminByEmail('owner@example.com')).toBeUndefined();
    expect(validateSession(t)).not.toBeNull();
    expect((await attemptLogin({ email: 'NEW.owner@example.com', password: 'first-password-1', ip: '3.3.3.3' })).ok).toBe(true);
  });

  it('needs the current password and a valid, unused address', async () => {
    await expect(changeEmail({ userId, current: 'wrong', email: 'x@example.com' })).rejects.toThrow(/Mật khẩu/);
    for (const bad of ['', 'not-an-email', 'a@b', 'a b@c.vn', 'x'.repeat(250) + '@example.com']) {
      await expect(changeEmail({ userId, current: 'first-password-1', email: bad }), bad).rejects.toThrow(ValidationError);
    }
    expect(findAdminByEmail('owner@example.com')?.id).toBe(userId);
  });

  it('refuses an address another admin already uses, but accepts the unchanged one', async () => {
    await ensureAdmin('second@example.com', 'another-password-9');
    await expect(changeEmail({ userId, current: 'first-password-1', email: 'Second@Example.com' })).rejects.toThrow(/đã được dùng/);
    await expect(changeEmail({ userId, current: 'first-password-1', email: 'owner@example.com' })).resolves.toBeUndefined();
  });

  it('rate-limits wrong passwords like the password change does', async () => {
    for (let i = 0; i < 5; i++) await expect(changeEmail({ userId, current: 'wrong', email: 'x@example.com' })).rejects.toThrow(ValidationError);
    await expect(changeEmail({ userId, current: 'first-password-1', email: 'x@example.com' })).rejects.toThrow(/Quá nhiều/);
  });
});

describe('session revocation', () => {
  it('revokeSessions removes all sessions of the user, or all but one', () => {
    const a = createSession(userId).token;
    const b = createSession(userId).token;
    revokeSessions(userId, a);
    expect(validateSession(a)).not.toBeNull();
    expect(validateSession(b)).toBeNull();
    revokeSessions(userId);
    expect(validateSession(a)).toBeNull();
  });

  it('resetting the password through the seed signs every session out', async () => {
    const t = createSession(userId).token;
    await ensureAdmin('owner@example.com', 'brand-new-password-3');
    expect(validateSession(t)).toBeNull();
  });
});

describe('rate limiter memory', () => {
  it('forgets keys whose attempts have all expired', () => {
    let now = 0;
    const rl = createRateLimiter({ max: 2, windowMs: 1000, now: () => now });
    for (let i = 0; i < 50; i++) rl.attempt(`k${i}`);
    expect(rl.size()).toBe(50);
    now = 5000;
    rl.attempt('fresh');
    expect(rl.size()).toBe(1);
  });
});
