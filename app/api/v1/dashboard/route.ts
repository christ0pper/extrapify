import { NextRequest, NextResponse } from 'next/server';
import { findApiKeyByRawKey, normalizeApiKey } from '../../../../lib/api-keys';
import { supabase } from '../../../../lib/supabase';

type DashboardExtraction = {
  id: string;
  url: string;
  status: string;
  tokens_used: number | null;
  cost_usd: number | null;
  confidence: number | null;
  created_at: string;
};

type DashboardApiKeyRow = {
  id: string;
  tier: string | null;
  requests_used: number;
  requests_limit: number;
  created_at: string;
};

type MonthlyExtractionRow = {
  tokens_used: number | null;
  cost_usd: number | null;
};

type DashboardExtractionRow = {
  id: string;
  url: string;
  status: string;
  tokens_used: number | null;
  cost_usd: number | null;
  result: Record<string, unknown> | Array<Record<string, unknown>> | null;
  created_at: string;
  schema: Record<string, string> | null;
};

async function getKeyFromRequest(req: NextRequest) {
  if (req.method === 'GET') {
    return normalizeApiKey(req.nextUrl.searchParams.get('key'));
  }

  try {
    const body = await req.json();
    return normalizeApiKey(body?.key);
  } catch {
    return null;
  }
}

async function handleDashboardRequest(req: NextRequest) {
  const key = await getKeyFromRequest(req);
  if (!key) {
    return NextResponse.json({ error: 'Missing key' }, { status: 400 });
  }

  const { data, error } = await findApiKeyByRawKey(
    key,
    'id, tier, requests_used, requests_limit, created_at'
  ) as { data: DashboardApiKeyRow | null; error: unknown };

  if (error || !data) {
    return NextResponse.json({ error: 'API key not found' }, { status: 404 });
  }

  // Aggregate usage stats this month
  const startOfMonth = new Date();
  startOfMonth.setUTCDate(1);
  startOfMonth.setUTCHours(0, 0, 0, 0);

  const { data: monthly } = await supabase
    .from('extractions')
    .select('tokens_used, cost_usd, status, result')
    .eq('api_key_id', data.id)
    .gte('created_at', startOfMonth.toISOString());

  const monthlyRows = (monthly ?? []) as MonthlyExtractionRow[];
  const monthExtractions = monthlyRows.length;
  const monthCostUsd =
    monthlyRows.reduce((acc, row) => acc + Number(row.cost_usd ?? 0), 0) ?? 0;
  const monthTokens =
    monthlyRows.reduce((acc, row) => acc + Number(row.tokens_used ?? 0), 0) ?? 0;

  const { data: extractions, error: extractionsError } = await supabase
    .from('extractions')
    .select('id, url, status, tokens_used, cost_usd, result, created_at, schema')
    .eq('api_key_id', data.id)
    .order('created_at', { ascending: false })
    .limit(10);

  if (extractionsError) {
    return NextResponse.json(
      { error: 'Failed to load extractions' },
      { status: 500 }
    );
  }

  const recentExtractions: DashboardExtraction[] = (
    (extractions ?? []) as DashboardExtractionRow[]
  ).map((row) => {
    let confidence: number | null = null;

    if (row.status === 'success' && row.result && row.schema) {
      const totalFields = Object.keys(row.schema).length;
      const items = Array.isArray(row.result) ? row.result : [row.result];

      if (totalFields && items.length) {
        confidence =
          items.reduce((acc, item) => {
            const filled = Object.values(item ?? {}).filter(
              (value) => value !== null && value !== ''
            ).length;

            return acc + filled / totalFields;
          }, 0) / items.length;
      }
    }

    return {
      id: row.id,
      url: row.url,
      status: row.status,
      tokens_used: row.tokens_used,
      cost_usd: row.cost_usd,
      confidence,
      created_at: row.created_at,
    };
  });

  return NextResponse.json({
    tier: data.tier,
    requests_used: data.requests_used,
    requests_limit: data.requests_limit,
    created_at: data.created_at,
    month: {
      extractions: monthExtractions,
      cost_usd: monthCostUsd,
      tokens_used: monthTokens,
    },
    extractions: recentExtractions,
  });
}

export async function GET(req: NextRequest) {
  return handleDashboardRequest(req);
}

export async function POST(req: NextRequest) {
  return handleDashboardRequest(req);
}
