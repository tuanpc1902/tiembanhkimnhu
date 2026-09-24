import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'node:fs';
import Database from 'better-sqlite3';
import { resetDbForTests } from '@/db/client';
import { saveCategory } from '@/lib/content/categories';
import { createSession, SESSION_COOKIE } from '@/lib/auth/session';
import { ensureAdmin, findAdminByEmail } from '@/lib/auth/users';
import { backupFilename, createDbSnapshot } from '@/lib/backup';

let token: string | undefined;
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: (n: string) => (n === SESSION_COOKIE && token ? { name: n, value: token } : undefined) }),
}));
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

import { GET } from '@/app/admin/(panel)/backup/route';

beforeEach(async () => {
  resetDbForTests();
  token = undefined;
  await ensureAdmin('owner@example.com', 'first-password-1');
  saveCategory({ parentId: null, isSeasonal: false, isActive: true, name: { vi: { name: 'Bánh kem' }, en: { name: 'Cakes' } } });
});

describe('createDbSnapshot', () => {
  it('copies the whole database, keeps the admin account but drops live sessions, and cleans up its temp file', async () => {
    createSession(findAdminByEmail('owner@example.com')!.id);
    const snap = await createDbSnapshot();
    expect(fs.existsSync(snap.path)).toBe(true);
    const copy = new Database(snap.path, { readonly: true });
    expect(copy.prepare('select count(*) c from categories').get()).toEqual({ c: 1 });
    expect(copy.prepare('select count(*) c from admin_users').get()).toEqual({ c: 1 });
    expect(copy.prepare('select count(*) c from sessions').get()).toEqual({ c: 0 });
    copy.close();
    await snap.cleanup();
    expect(fs.existsSync(snap.path)).toBe(false);
  });
});

describe('backupFilename', () => {
  it('names the file with the Vietnam-time date and hour', () => {
    expect(backupFilename(Date.UTC(2026, 8, 24, 17, 5))).toBe('kim-nhu-db-20260925-0005.sqlite');
  });
});

describe('GET /admin/backup', () => {
  it('sends visitors to the login page', async () => {
    await expect(GET()).rejects.toThrow('NEXT_REDIRECT:/admin/login');
  });

  it('gives the admin the database as a private download', async () => {
    token = createSession(findAdminByEmail('owner@example.com')!.id).token;
    const res = await GET();
    expect(res.status).toBe(200);
    expect(res.headers.get('content-disposition')).toMatch(/^attachment; filename="kim-nhu-db-\d{8}-\d{4}\.sqlite"$/);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(res.headers.get('content-type')).toBe('application/vnd.sqlite3');
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect(new TextDecoder().decode(bytes.slice(0, 15))).toBe('SQLite format 3');
  });
});
