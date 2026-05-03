import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { supabase } from '../../../../lib/supabase';
import { hashApiKey } from '../../../../lib/hash';

export async function POST(req: NextRequest) {
  try {
    const { key } = await req.json();
    if (!key || typeof key !== 'string') {
      return NextResponse.json({ error: 'Missing key' }, { status: 400 });
    }

    const oldHash = hashApiKey(key.trim());

    const { data: existing, error: lookupErr } = await supabase
      .from('api_keys')
      .select('id')
      .eq('key_hash', oldHash)
      .maybeSingle();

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
