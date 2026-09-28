import { NextResponse, type NextRequest } from 'next/server';
import { routeRedirect } from '@/lib/redirects';

export function proxy(req: NextRequest) {
  const r = routeRedirect(req.nextUrl.pathname, req.nextUrl.search, req.headers.get('accept-language'));
  if (!r) return NextResponse.next();
  return NextResponse.redirect(new URL(r.location, req.url), r.status);
}

// /admin and /uploads are excluded on purpose: routeRedirect ignores them anyway, and when the proxy runs Next copies
// the request body with a 10 MB cap (proxyClientMaxBodySize), which silently truncates multi-photo uploads.
export const config = { matcher: ['/((?!admin|uploads|_next/static|_next/image|favicon.ico).*)'] };
