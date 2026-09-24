import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import { migrate } from 'drizzle-orm/better-sqlite3/migrator';
import { getConfig } from '@/lib/config';
import * as schema from './schema';

export type Db = BetterSQLite3Database<typeof schema> & { $client: Database.Database };

export function createDb(file: string): Db {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const sqlite = new Database(file);
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');
  sqlite.pragma('busy_timeout = 5000');
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: path.join(process.cwd(), 'drizzle') });
  return db;
}

const g = globalThis as unknown as { __knDb?: Db };

export function getDb(): Db {
  if (!g.__knDb) g.__knDb = createDb(getConfig().databasePath);
  return g.__knDb;
}

export function resetDbForTests(): Db {
  try {
    g.__knDb?.$client.close();
  } catch {
    /* already closed */
  }
  g.__knDb = createDb(':memory:');
  return g.__knDb;
}
