import { type NextRequest, NextResponse } from 'next/server';

export async function proxy(request: NextRequest) {
  return NextResponse.next({
    request: {
      headers: request.headers,
    },
  });
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/account/:path*',
  ],
};
