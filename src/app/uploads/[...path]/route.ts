import fs from 'node:fs/promises';
import { parseWidth, resolveUploadPath } from '@/lib/uploads/path';
import { getResizedImage } from '@/lib/uploads/resize';

// Uploads are content-addressed (the name is a hash of the bytes), so a URL never changes meaning: cache it forever.
const HEADERS = { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=31536000, immutable' };

/** `/uploads/2026/09/<hash>.webp` is the original; add `?w=320|480|640|960|1280` for a smaller copy. */
export async function GET(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path: parts } = await ctx.params;
  const rel = parts.join('/');
  const abs = resolveUploadPath(rel);
  if (!abs) return new Response('Not found', { status: 404 });
  try {
    const width = parseWidth(new URL(req.url).searchParams.get('w'));
    const data = width ? await getResizedImage(rel, width) : await fs.readFile(abs);
    if (!data) return new Response('Not found', { status: 404 });
    return new Response(new Uint8Array(data), { headers: HEADERS });
  } catch {
    return new Response('Not found', { status: 404 });
  }
}
