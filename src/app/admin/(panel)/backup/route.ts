import fs from 'node:fs';
import { requireAdmin } from '@/lib/auth/guard';
import { backupFilename, createDbSnapshot } from '@/lib/backup';

export const dynamic = 'force-dynamic';

/** Downloads a copy of the database (menu, news, pages, settings, messages, admin login). Photos are not included. */
export async function GET(): Promise<Response> {
  await requireAdmin();
  const snap = await createDbSnapshot();
  try {
    const bytes = fs.readFileSync(snap.path);
    return new Response(new Uint8Array(bytes), {
      headers: {
        'Content-Type': 'application/vnd.sqlite3',
        'Content-Disposition': `attachment; filename="${backupFilename()}"`,
        'Cache-Control': 'no-store',
        'Content-Length': String(bytes.length),
      },
    });
  } finally {
    await snap.cleanup();
  }
}
