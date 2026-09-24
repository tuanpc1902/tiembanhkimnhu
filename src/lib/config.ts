import path from 'node:path';

export function getConfig(env: Record<string, string | undefined> = process.env) {
  return {
    databasePath: env.DATABASE_PATH ?? path.join(process.cwd(), 'data', 'app.db'),
    uploadsDir: env.UPLOADS_DIR ?? path.join(process.cwd(), 'uploads'),
    sessionDays: 7,
    maxUploadBytes: 10 * 1024 * 1024,
    siteUrl: env.SITE_URL ?? 'http://localhost:3000',
  };
}
