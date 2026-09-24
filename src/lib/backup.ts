import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { getDb } from '@/db/client';

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

/** e.g. kim-nhu-db-20260925-0005.sqlite, using Vietnam time. */
export function backupFilename(now = Date.now()): string {
  const iso = new Date(now + VN_OFFSET_MS).toISOString(); // 2026-09-25T00:05:...
  return `kim-nhu-db-${iso.slice(0, 10).replace(/-/g, '')}-${iso.slice(11, 13)}${iso.slice(14, 16)}.sqlite`;
}

/**
 * A consistent copy of the live database in a temp file (SQLite's online backup, safe while the site is running).
 * Signed-in sessions are removed from the copy: a backup must not be usable to sign in.
 */
export async function createDbSnapshot(): Promise<{ path: string; cleanup: () => Promise<void> }> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kn-backup-'));
  const file = path.join(dir, 'snapshot.sqlite');
  const cleanup = async () => fs.rmSync(dir, { recursive: true, force: true });
  try {
    await getDb().$client.backup(file);
    const copy = new Database(file);
    try {
      copy.prepare('DELETE FROM sessions').run();
      copy.pragma('wal_checkpoint(TRUNCATE)');
      copy.pragma('journal_mode = DELETE'); // a single self-contained file, no -wal/-shm companions
      copy.exec('VACUUM');
    } finally {
      copy.close();
    }
  } catch (e) {
    await cleanup();
    throw e;
  }
  return { path: file, cleanup };
}
