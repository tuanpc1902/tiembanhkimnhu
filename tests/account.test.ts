import { describe, it, expect, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { ValidationError } from '@/lib/content/translations';
import { createRateLimiter } from '@/lib/auth/rate-limit';
import { createSession, validateSession } from '@/lib/auth/session';
import { ensureAdmin, findAdminByEmail } from '@/lib/auth/users';
import { attemptLogin, resetLoginLimiters } from '@/lib/auth/login';
import { changePassword, resetAccountLimiter } from '@/lib/auth/account';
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
    await expect(changePassword({ userId, current: 'first-password-1', next: 'short' })).rejects.toThrow(/10/);
    await expect(changePassword({ userId, current: 'first-password-1', next: 'first-password-1' })).rejects.toThrow(ValidationError);
    expect((await attemptLogin({ email: 'owner@example.com', password: 'first-password-1', ip: '2.2.2.2' })).ok).toBe(true);
  });

  it('does not count typos in the new password against the wrong-password limit', async () => {
    for (let i = 0; i < 6; i++) {
      await expect(changePassword({ userId, current: 'first-password-1', next: 'short' })).rejects.toThrow(/10/);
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
