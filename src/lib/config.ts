import path from 'node:path';

export function getConfig(env: Record<string, string | undefined> = process.env) {
  return {
    databasePath: env.DATABASE_PATH ?? path.join(process.cwd(), 'data', 'app.db'),
    uploadsDir: env.UPLOADS_DIR ?? path.join(process.cwd(), 'uploads'),
    sessionDays: 7,
    maxUploadBytes: 10 * 1024 * 1024,
    siteUrl: env.SITE_URL ?? 'http://localhost:3000',
    // Sign-in attempts allowed per address per 15 minutes. Only the end-to-end tests raise it: they sign in dozens of times from one machine.
    loginMaxPerIp: Number.isInteger(Number(env.LOGIN_MAX_PER_IP)) && Number(env.LOGIN_MAX_PER_IP) > 0 ? Number(env.LOGIN_MAX_PER_IP) : 30,
  };
}
