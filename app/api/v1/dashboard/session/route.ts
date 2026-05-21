import { NextRequest } from 'next/server';
import { getDashboardPayload } from '@/lib/dashboard-data';
import { findApiKeyByRawKey, normalizeApiKey } from '@/lib/api-keys';
import {
  createDashboardSession,
  destroyDashboardSession,
  getAuthenticatedDashboardSession,
} from '@/lib/dashboard-session';
import { jsonWithRequestId, getRequestId, logError, logInfo, logWarn } from '@/lib/observability';
import { claimRouteRateLimit } from '@/lib/request-rate-limit';

type DashboardLoginRow = {
  id: string;
  user_id: string | null;
};

async function parseApiKey(request: NextRequest) {
  const headerKey = normalizeApiKey(request.headers.get('x-api-key'));

  if (headerKey) {
    return headerKey;
  }

  try {
    const body = await request.json();
    return normalizeApiKey(body?.key);
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const requestId = getRequestId(request);

  try {
    const session = await getAuthenticatedDashboardSession();

    if (!session) {
      return jsonWithRequestId({ authenticated: false }, requestId, {
        status: 401,
      });
    }

    const payload = await getDashboardPayload(session.api_key_id, session.key_suffix);
    return jsonWithRequestId({ authenticated: true, dashboard: payload }, requestId);
  } catch (error: unknown) {
    logError('dashboard.session_fetch_failed', {
      error: error instanceof Error ? error.message : 'Unknown error',
      requestId,
    });

    return jsonWithRequestId({ error: 'Failed to verify dashboard session' }, requestId, {
      status: 500,
    });
  }
}

export async function POST(request: NextRequest) {
  const requestId = getRequestId(request);

  try {
    const rateLimit = await claimRouteRateLimit({
      maxAttempts: 10,
      request,
      scope: 'dashboard-login',
      windowSeconds: 900,
    });

    if (!rateLimit.allowed) {
      logWarn('dashboard.login_rate_limited', { requestId });
      return jsonWithRequestId(
        { error: 'Too many login attempts. Please try again later.' },
        requestId,
        { status: 429 },
        rateLimit.headers
      );
    }

    const apiKey = await parseApiKey(request);

    if (!apiKey) {
      return jsonWithRequestId({ error: 'Missing API key' }, requestId, { status: 400 }, rateLimit.headers);
    }

    const { data, error } = await findApiKeyByRawKey<DashboardLoginRow>(apiKey, 'id, user_id');

    if (error || !data) {
      logWarn('dashboard.login_failed', { reason: 'invalid_api_key', requestId });
      return jsonWithRequestId({ error: 'API key not found' }, requestId, { status: 404 }, rateLimit.headers);
    }

    await createDashboardSession({
      apiKeyId: data.id,
      keySuffix: apiKey.slice(-4),
      userId: data.user_id,
    });

    const payload = await getDashboardPayload(data.id, apiKey.slice(-4));
    logInfo('dashboard.login_succeeded', {
      apiKeyId: data.id,
      requestId,
      userId: data.user_id,
    });

    return jsonWithRequestId({ authenticated: true, dashboard: payload }, requestId, undefined, rateLimit.headers);
  } catch (error: unknown) {
    logError('dashboard.login_error', {
      error: error instanceof Error ? error.message : 'Unknown error',
      requestId,
    });

    return jsonWithRequestId({ error: 'Unable to sign in to the dashboard' }, requestId, {
      status: 500,
    });
  }
}

export async function DELETE(request: NextRequest) {
  const requestId = getRequestId(request);

  try {
    const session = await getAuthenticatedDashboardSession();

    if (session) {
      await destroyDashboardSession();
      logInfo('dashboard.logout_succeeded', {
        apiKeyId: session.api_key_id,
        requestId,
      });
    }

    return jsonWithRequestId({ ok: true }, requestId);
  } catch (error: unknown) {
    logError('dashboard.logout_failed', {
      error: error instanceof Error ? error.message : 'Unknown error',
      requestId,
    });

    return jsonWithRequestId({ error: 'Unable to sign out' }, requestId, {
      status: 500,
    });
  }
}
