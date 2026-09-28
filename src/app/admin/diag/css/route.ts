import { createHash } from 'node:crypto';

// Development aid for /admin/diag: reports what THIS server sends for a stylesheet, so the page can compare it with
// what the browser actually received. Only exists outside production, and only for same-server /_next/static CSS files.
export async function GET(req: Request) {
  if (process.env.NODE_ENV === 'production') return new Response('Not found', { status: 404 });
  const url = new URL(req.url);
  const path = url.searchParams.get('path') ?? '';
  if (!/^\/_next\/static\/[\w\-./%]+\.css$/.test(path) || path.includes('..')) {
    return Response.json({ error: 'bad path' }, { status: 400 });
  }
  const res = await fetch(url.origin + path, { cache: 'no-store' });
  const text = await res.text();
  return Response.json({ status: res.status, length: text.length, sha1: createHash('sha1').update(text).digest('hex') });
}
