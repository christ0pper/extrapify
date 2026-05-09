import { NextRequest, NextResponse } from 'next/server';
import {
  capitalCookieName,
  getCapitalCookieOptions,
  getCapitalSessionValue,
  isCapitalAccessConfigured,
  isCapitalPasswordValid,
} from '@/lib/capital-auth';

function redirectToCapital(request: NextRequest, error?: string) {
  const url = new URL('/capital', request.url);

  if (error) {
    url.searchParams.set('error', error);
  }

  return NextResponse.redirect(url);
}

export async function GET(request: NextRequest) {
  return redirectToCapital(request);
}

export async function POST(request: NextRequest) {
  if (!isCapitalAccessConfigured()) {
    return redirectToCapital(request, 'missing-config');
  }

  const formData = await request.formData();
  const password = formData.get('password');

  if (!isCapitalPasswordValid(password)) {
    return redirectToCapital(request, 'invalid-password');
  }

  const response = redirectToCapital(request);
  response.cookies.set(
    capitalCookieName,
    getCapitalSessionValue(),
    getCapitalCookieOptions()
  );

  return response;
}
