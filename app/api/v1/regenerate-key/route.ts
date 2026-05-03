import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { findApiKeyByRawKey, normalizeApiKey } from '../../../../lib/api-keys';
import { hashApiKey } from '../../../../lib/hash';
import { supabase } from '../../../../lib/supabase';

export async function POST(req: NextRequest) {
  try {
    const { key } = await req.json();
    const normalizedKey = normalizeApiKey(key);

    if (!normalizedKey) {
      return NextResponse.json({ error: 'Missing key' }, { status: 400 });
    }

    const { data: existing, error: lookupErr } = await findApiKeyByRawKey(
      normalizedKey,
      'id'
    );

    if (lookupErr || !existing) {
      return NextResponse.json({ error: 'API key not found' }, { status: 404 });
    }

    const newRaw = 'sk_live_' + crypto.randomBytes(24).toString('hex');
    const newHash = hashApiKey(newRaw);

    const { error: updateErr } = await supabase
      .from('api_keys')
      .update({ key_hash: newHash })
      .eq('id', existing.id);

    if (updateErr) {
      return NextResponse.json({ error: 'Failed to regenerate' }, { status: 500 });
    }

    return NextResponse.json({ api_key: newRaw });
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
