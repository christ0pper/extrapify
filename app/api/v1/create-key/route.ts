import { NextResponse } from 'next/server';
import { createApiKeyRecord } from '../../../../lib/api-key-factory';
import { FREE_REQUEST_LIMIT } from '../../../../lib/pricing';

export async function POST() {
  try {
    const { rawKey } = await createApiKeyRecord({
      requestsLimit: FREE_REQUEST_LIMIT,
      tier: 'free',
    });

    return NextResponse.json({
      api_key: rawKey,
      message: 'Store this key securely. It will not be shown again.',
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Internal server error';

    console.error('ERROR:', message);

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
