import { NextRequest, NextResponse } from 'next/server';
import {
  capitalCookieName,
  getCapitalCookieOptions,
  getCapitalSessionValue,
  isCapitalAccessConfigured,
  isCapitalPasswordValid,
} from '@/lib/capital-auth';
import { getRequestId, logInfo, logWarn } from '@/lib/observability';
import { claimRouteRateLimit } from '@/lib/request-rate-limit';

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
  const requestId = getRequestId(request);

  if (!isCapitalAccessConfigured()) {
    return redirectToCapital(request, 'missing-config');
  }

  const rateLimit = await claimRouteRateLimit({
    maxAttempts: 5,
    request,
    scope: 'capital-login',
    windowSeconds: 900,
  });

  if (!rateLimit.allowed) {
    logWarn('capital.login_rate_limited', { requestId });
    return redirectToCapital(request, 'rate-limited');
  }

  const formData = await request.formData();
  const password = formData.get('password');

  if (!isCapitalPasswordValid(password)) {
    logWarn('capital.login_failed', { requestId });
    return redirectToCapital(request, 'invalid-password');
  }

  const response = redirectToCapital(request);
  response.cookies.set(
    capitalCookieName,
    getCapitalSessionValue(),
    getCapitalCookieOptions()
  );
  logInfo('capital.login_succeeded', { requestId });

  return response;
}
