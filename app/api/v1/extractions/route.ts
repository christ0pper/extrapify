import { NextRequest, NextResponse } from 'next/server';
import { findApiKeyByRawKey, normalizeApiKey } from '../../../../lib/api-keys';
import { supabase } from '../../../../lib/supabase';

type ExtractionRow = {
  id: string;
  url: string;
  status: string;
  tokens_used: number | null;
  cost_usd: number | null;
  result: Record<string, unknown> | Array<Record<string, unknown>> | null;
  created_at: string;
  schema: Record<string, string> | null;
};

export async function GET(req: NextRequest) {
  const key = normalizeApiKey(req.nextUrl.searchParams.get('key'));
  if (!key) {
    return NextResponse.json({ error: 'Missing key' }, { status: 400 });
  }

  const { data: keyRow, error: keyErr } = await findApiKeyByRawKey(key, 'id');

  if (keyErr || !keyRow) {
    return NextResponse.json({ error: 'API key not found' }, { status: 404 });
  }

  const { data, error } = await supabase
    .from('extractions')
    .select('id, url, status, tokens_used, cost_usd, result, created_at, schema')
    .eq('api_key_id', keyRow.id)
    .order('created_at', { ascending: false })
    .limit(10);

  if (error) {
    return NextResponse.json({ error: 'Failed to load extractions' }, { status: 500 });
  }

  // Compute confidence per row from result + schema (matches /extract logic)
  const rows = ((data ?? []) as ExtractionRow[]).map((row) => {
    let confidence: number | null = null;

    if (row.status === 'success' && row.result && row.schema) {
      const totalFields = Object.keys(row.schema).length;
      const items = Array.isArray(row.result) ? row.result : [row.result];

      if (totalFields && items.length) {
        confidence =
          items.reduce((acc, item) => {
            const filled = Object.values(item ?? {}).filter(
              (v) => v !== null && v !== ''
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

  return NextResponse.json({ extractions: rows });
}
