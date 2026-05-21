import { supabase } from '@/lib/supabase';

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

type DashboardExtractionRow = DashboardExtraction;

export type DashboardPayload = {
  created_at: string;
  extractions: DashboardExtraction[];
  key_suffix: string;
  month: {
    cost_usd: number;
    extractions: number;
    tokens_used: number;
  };
  requests_limit: number;
  requests_used: number;
  tier: string | null;
};

export async function getDashboardPayload(apiKeyId: string, keySuffix: string) {
  const { data: apiKeyRow, error: apiKeyError } = await supabase
    .from('api_keys')
    .select('id, tier, requests_used, requests_limit, created_at')
    .eq('id', apiKeyId)
    .maybeSingle();

  if (apiKeyError || !apiKeyRow) {
    throw new Error(apiKeyError?.message || 'API key not found');
  }

  const keyData = apiKeyRow as DashboardApiKeyRow;
  const startOfMonth = new Date();
  startOfMonth.setUTCDate(1);
  startOfMonth.setUTCHours(0, 0, 0, 0);

  const { data: monthly, error: monthlyError } = await supabase
    .from('extractions')
    .select('tokens_used, cost_usd')
    .eq('api_key_id', apiKeyId)
    .gte('created_at', startOfMonth.toISOString());

  if (monthlyError) {
    throw new Error(monthlyError.message);
  }

  const { data: extractions, error: extractionsError } = await supabase
    .from('extractions')
    .select('id, url, status, tokens_used, cost_usd, confidence, created_at')
    .eq('api_key_id', apiKeyId)
    .order('created_at', { ascending: false })
    .limit(10);

  if (extractionsError) {
    throw new Error(extractionsError.message);
  }

  const monthlyRows = (monthly ?? []) as MonthlyExtractionRow[];

  return {
    created_at: keyData.created_at,
    extractions: ((extractions ?? []) as DashboardExtractionRow[]).map((row) => ({
      confidence: row.confidence,
      cost_usd: row.cost_usd,
      created_at: row.created_at,
      id: row.id,
      status: row.status,
      tokens_used: row.tokens_used,
      url: row.url,
    })),
    key_suffix: keySuffix,
    month: {
      cost_usd: monthlyRows.reduce((acc, row) => acc + Number(row.cost_usd ?? 0), 0),
      extractions: monthlyRows.length,
      tokens_used: monthlyRows.reduce((acc, row) => acc + Number(row.tokens_used ?? 0), 0),
    },
    requests_limit: keyData.requests_limit,
    requests_used: keyData.requests_used,
    tier: keyData.tier,
  } satisfies DashboardPayload;
}
