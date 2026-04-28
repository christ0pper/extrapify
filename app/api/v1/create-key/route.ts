import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { supabase } from './../../../../lib/supabase';
import { hashApiKey } from '../../../../lib/hash';

export async function POST(req: NextRequest) {
  try {
    // 🔐 Generate secure random key
    const rawKey = "sk_live_" + crypto.randomBytes(24).toString('hex');

    // 🔒 Hash it
    const keyHash = hashApiKey(rawKey);

    // 💾 Store ONLY hash
    const { error } = await supabase.from('api_keys').insert({
      key_hash: keyHash,
      requests_limit: 100, // free tier default
    });

    if (error) {
      console.error('DB ERROR:', error.message);

      return NextResponse.json(
        { error: 'Failed to create API key' },
        { status: 500 }
      );
    }

    // ✅ Return raw key ONCE
    return NextResponse.json({
      api_key: rawKey,
      message: 'Store this key securely. It will not be shown again.',
    });

  } catch (err: any) {
    console.error('ERROR:', err?.message);

    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}