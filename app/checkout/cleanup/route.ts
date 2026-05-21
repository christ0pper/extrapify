import { NextRequest, NextResponse } from 'next/server';
import { clearCheckoutAccessCookie } from '@/lib/checkout-session';

export async function GET(request: NextRequest) {
  const redirectTo = request.nextUrl.searchParams.get('to') ?? '/';
  const safeRedirect = redirectTo.startsWith('/') ? redirectTo : '/';

  await clearCheckoutAccessCookie();

  return NextResponse.redirect(new URL(safeRedirect, request.url), 303);
}
