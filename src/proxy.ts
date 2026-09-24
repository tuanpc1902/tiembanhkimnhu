import { NextResponse, type NextRequest } from 'next/server';
import { routeRedirect } from '@/lib/redirects';

export function proxy(req: NextRequest) {
  const r = routeRedirect(req.nextUrl.pathname, req.nextUrl.search, req.headers.get('accept-language'));
  if (!r) return NextResponse.next();
  return NextResponse.redirect(new URL(r.location, req.url), r.status);
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] };
