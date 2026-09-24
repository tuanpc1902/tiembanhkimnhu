import { describe, it, expect, beforeEach } from 'vitest';
import { resetDbForTests } from '@/db/client';
import { hashPassword, verifyPassword } from '@/lib/auth/password';
import { createSession, validateSession, deleteSession } from '@/lib/auth/session';
import { createRateLimiter } from '@/lib/auth/rate-limit';
import { ensureAdmin, findAdminByEmail } from '@/lib/auth/users';
import { attemptLogin, resetLoginLimiters } from '@/lib/auth/login';

describe('password', () => {
  it('hashes and verifies', async () => {
    const h = await hashPassword('correct horse battery');
    expect(h).not.toContain('correct horse');
    expect(await verifyPassword('correct horse battery', h)).toBe(true);
    expect(await verifyPassword('wrong', h)).toBe(false);
  });
});

describe('rate limiter', () => {
  it('blocks after max attempts inside the window and recovers after it', () => {
    let now = 0;
    const rl = createRateLimiter({ max: 2, windowMs: 1000, now: () => now });
    expect(rl.attempt('k')).toBe(true);
    expect(rl.attempt('k')).toBe(true);
    expect(rl.attempt('k')).toBe(false);
    now = 1001;
    expect(rl.attempt('k')).toBe(true);
  });

  it('reset clears the counter', () => {
    const rl = createRateLimiter({ max: 1, windowMs: 1000 });
    rl.attempt('k');
    rl.reset('k');
    expect(rl.attempt('k')).toBe(true);
  });
});

describe('sessions and login', () => {
  beforeEach(async () => {
    resetDbForTests();
    resetLoginLimiters();
    await ensureAdmin('Owner@Example.com', 'a-long-password-1');
  });

  it('rejects short admin passwords', async () => {
    await expect(ensureAdmin('x@example.com', 'short')).rejects.toThrow();
  });

  it('stores emails lower-cased and updates the password on re-run', async () => {
    expect(findAdminByEmail('owner@example.com')).toBeTruthy();
    const again = await ensureAdmin('owner@example.com', 'another-long-pass-2');
    expect(again.created).toBe(false);
    const ok = await attemptLogin({ email: 'owner@example.com', password: 'another-long-pass-2', ip: '1.1.1.1' });
    expect(ok.ok).toBe(true);
  });

  it('creates, validates, expires and deletes sessions', () => {
    const user = findAdminByEmail('owner@example.com')!;
    const { token, expiresAt } = createSession(user.id, 1000);
    expect(validateSession(token, 1001)).toEqual({ userId: user.id, email: 'owner@example.com' });
    expect(validateSession(token, expiresAt + 1)).toBeNull();
    const second = createSession(user.id).token;
    deleteSession(second);
    expect(validateSession(second)).toBeNull();
    expect(validateSession(undefined)).toBeNull();
    expect(validateSession('not-a-token')).toBeNull();
  });

  it('logs in with correct credentials', async () => {
    const r = await attemptLogin({ email: ' OWNER@example.com ', password: 'a-long-password-1', ip: '2.2.2.2' });
    expect(r.ok).toBe(true);
  });

  it('gives the same failure for unknown email and wrong password', async () => {
    const a = await attemptLogin({ email: 'nobody@example.com', password: 'x', ip: '3.3.3.3' });
    const b = await attemptLogin({ email: 'owner@example.com', password: 'x', ip: '3.3.3.3' });
    expect(a).toEqual({ ok: false, reason: 'invalid' });
    expect(b).toEqual({ ok: false, reason: 'invalid' });
  });

  it('locks out after 5 bad attempts even if the next password is correct', async () => {
    for (let i = 0; i < 5; i++) {
      await attemptLogin({ email: 'owner@example.com', password: 'bad', ip: '4.4.4.4' });
    }
    const r = await attemptLogin({ email: 'owner@example.com', password: 'a-long-password-1', ip: '4.4.4.4' });
    expect(r).toEqual({ ok: false, reason: 'limited' });
  });

  it('a successful login resets the per-account counter', async () => {
    for (let i = 0; i < 4; i++) {
      await attemptLogin({ email: 'owner@example.com', password: 'bad', ip: '5.5.5.5' });
    }
    expect((await attemptLogin({ email: 'owner@example.com', password: 'a-long-password-1', ip: '5.5.5.5' })).ok).toBe(true);
    expect((await attemptLogin({ email: 'owner@example.com', password: 'bad', ip: '5.5.5.5' })).ok).toBe(false);
  });
});
