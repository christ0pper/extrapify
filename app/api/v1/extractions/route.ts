import { NextRequest } from 'next/server';
import { getAuthenticatedDashboardSession } from '@/lib/dashboard-session';
import { jsonWithRequestId, getRequestId, logError } from '@/lib/observability';
import { supabase } from '@/lib/supabase';

type ExtractionRow = {
  confidence: number | null;
  id: string;
  url: string;
  status: string;
  tokens_used: number | null;
  cost_usd: number | null;
  created_at: string;
};

export async function GET(request: NextRequest) {
  const requestId = getRequestId(request);

  try {
    const session = await getAuthenticatedDashboardSession();

    if (!session) {
      return jsonWithRequestId({ error: 'Dashboard session required' }, requestId, {
        status: 401,
      });
    }

    const { data, error } = await supabase
      .from('extractions')
      .select('id, url, status, tokens_used, cost_usd, confidence, created_at')
      .eq('api_key_id', session.api_key_id)
      .order('created_at', { ascending: false })
      .limit(10);

    if (error) {
      throw new Error(error.message);
    }

    const rows = ((data ?? []) as ExtractionRow[]).map((row) => ({
      confidence: row.confidence,
      cost_usd: row.cost_usd,
      created_at: row.created_at,
      id: row.id,
      status: row.status,
      tokens_used: row.tokens_used,
      url: row.url,
    }));

    return jsonWithRequestId({ extractions: rows }, requestId);
  } catch (error: unknown) {
    logError('dashboard.extractions_fetch_failed', {
      error: error instanceof Error ? error.message : 'Unknown error',
      requestId,
    });

    return jsonWithRequestId({ error: 'Failed to load extractions' }, requestId, {
      status: 500,
    });
  }
}
