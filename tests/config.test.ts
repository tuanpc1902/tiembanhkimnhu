import { describe, it, expect } from 'vitest';
import path from 'node:path';
import { getConfig } from '@/lib/config';

describe('getConfig', () => {
  it('defaults to ./data and ./uploads under the working directory', () => {
    const c = getConfig({});
    expect(c.databasePath).toBe(path.join(process.cwd(), 'data', 'app.db'));
    expect(c.uploadsDir).toBe(path.join(process.cwd(), 'uploads'));
    expect(c.maxUploadBytes).toBe(10 * 1024 * 1024);
    expect(c.siteUrl).toBe('http://localhost:3000');
  });

  it('honours environment overrides', () => {
    const c = getConfig({ DATABASE_PATH: '/x/db.sqlite', UPLOADS_DIR: '/x/up', SITE_URL: 'https://a.example' });
    expect(c).toMatchObject({ databasePath: '/x/db.sqlite', uploadsDir: '/x/up', siteUrl: 'https://a.example' });
  });
});

describe('loginMaxPerIp', () => {
  it('defaults to 30 and accepts a positive whole number, ignoring anything else', () => {
    expect(getConfig({}).loginMaxPerIp).toBe(30);
    expect(getConfig({ LOGIN_MAX_PER_IP: '1000' }).loginMaxPerIp).toBe(1000);
    for (const bad of ['0', '-5', 'abc', '2.5', '']) expect(getConfig({ LOGIN_MAX_PER_IP: bad }).loginMaxPerIp).toBe(30);
  });
});
