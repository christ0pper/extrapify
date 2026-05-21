import { NextRequest } from 'next/server';
import { getDashboardPayload } from '@/lib/dashboard-data';
import { getAuthenticatedDashboardSession } from '@/lib/dashboard-session';
import { jsonWithRequestId, getRequestId, logError } from '@/lib/observability';

export async function GET(request: NextRequest) {
  const requestId = getRequestId(request);

  try {
    const session = await getAuthenticatedDashboardSession();

    if (!session) {
      return jsonWithRequestId({ error: 'Dashboard session required' }, requestId, {
        status: 401,
      });
    }

    const payload = await getDashboardPayload(session.api_key_id, session.key_suffix);
    return jsonWithRequestId(payload, requestId);
  } catch (error: unknown) {
    logError('dashboard.fetch_failed', {
      error: error instanceof Error ? error.message : 'Unknown error',
      requestId,
    });

    return jsonWithRequestId({ error: 'Failed to load dashboard' }, requestId, {
      status: 500,
    });
  }
}

export async function POST(request: NextRequest) {
  const requestId = getRequestId(request);

  return jsonWithRequestId(
    { error: 'Use GET with an authenticated dashboard session' },
    requestId,
    { status: 405 }
  );
}
