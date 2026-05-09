import { NextRequest, NextResponse } from 'next/server';
import { capitalCookieName, getCapitalCookieOptions } from '@/lib/capital-auth';

function redirectToCapital(request: NextRequest) {
  return NextResponse.redirect(new URL('/capital', request.url));
}

export async function GET(request: NextRequest) {
  return redirectToCapital(request);
}

export async function POST(request: NextRequest) {
  const response = redirectToCapital(request);

  response.cookies.set(capitalCookieName, '', {
    ...getCapitalCookieOptions(),
    maxAge: 0,
  });

  return response;
}
