import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '../../../../lib/supabase';
import { hashApiKey } from '../../../../lib/hash';

export async function GET(req: NextRequest) {
  const key = req.nextUrl.searchParams.get('key')?.trim();
  if (!key) {
    return NextResponse.json({ error: 'Missing key' }, { status: 400 });
  }

  const hashedKey = hashApiKey(key);

  const { data, error } = await supabase
    .from('api_keys')
    .select('id, tier, requests_used, requests_limit, created_at')
    .eq('key_hash', hashedKey)
    .maybeSingle();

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

  const monthExtractions = monthly?.length ?? 0;
  const monthCostUsd =
    monthly?.reduce((acc, r: any) => acc + Number(r.cost_usd ?? 0), 0) ?? 0;
  const monthTokens =
    monthly?.reduce((acc, r: any) => acc + Number(r.tokens_used ?? 0), 0) ?? 0;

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
  });
}
