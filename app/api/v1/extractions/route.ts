import { NextRequest, NextResponse } from 'next/server';
import { supabase } from '../../../../lib/supabase';
import { hashApiKey } from '../../../../lib/hash';

export async function GET(req: NextRequest) {
  const key = req.nextUrl.searchParams.get('key')?.trim();
  if (!key) {
    return NextResponse.json({ error: 'Missing key' }, { status: 400 });
  }

  const hashedKey = hashApiKey(key);

  const { data: keyRow, error: keyErr } = await supabase
    .from('api_keys')
    .select('id')
    .eq('key_hash', hashedKey)
    .maybeSingle();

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
  const rows = (data ?? []).map((r: any) => {
    let confidence: number | null = null;
    if (r.status === 'success' && r.result && r.schema) {
      const totalFields = Object.keys(r.schema).length;
      const items = Array.isArray(r.result) ? r.result : [r.result];
      if (totalFields && items.length) {
        confidence =
          items.reduce((acc: number, item: any) => {
            const filled = Object.values(item ?? {}).filter(
              (v) => v !== null && v !== ''
            ).length;
            return acc + filled / totalFields;
          }, 0) / items.length;
      }
    }
    return {
      id: r.id,
      url: r.url,
      status: r.status,
      tokens_used: r.tokens_used,
      cost_usd: r.cost_usd,
      confidence,
      created_at: r.created_at,
    };
  });

  return NextResponse.json({ extractions: rows });
}
