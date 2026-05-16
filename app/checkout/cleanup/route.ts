import { NextRequest, NextResponse } from 'next/server';
import { clearCheckoutStateCookie } from '@/lib/checkout-state';

export async function GET(request: NextRequest) {
  const redirectTo = request.nextUrl.searchParams.get('to') ?? '/';
  const safeRedirect = redirectTo.startsWith('/') ? redirectTo : '/';

  await clearCheckoutStateCookie();

  return NextResponse.redirect(new URL(safeRedirect, request.url), 303);
}
