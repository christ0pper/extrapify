import { NextRequest, NextResponse } from 'next/server';
import { getDodoClient } from '@/lib/dodo';
import { fulfillApiPlanPurchase } from '@/lib/payment-fulfillment';
import { findPricingTierByName } from '@/lib/pricing';
import { supabase } from '@/lib/supabase';

export async function POST(request: NextRequest) {
  const rawBody = await request.text();

  try {
    const dodo = getDodoClient();
    const event = dodo.webhooks.unwrap(rawBody, {
      headers: {
        'webhook-id': request.headers.get('webhook-id') ?? '',
        'webhook-signature': request.headers.get('webhook-signature') ?? '',
        'webhook-timestamp': request.headers.get('webhook-timestamp') ?? '',
      },
    });

    if (event.type !== 'payment.succeeded' && event.type !== 'payment.failed') {
      return NextResponse.json({ received: true });
    }

    const eventData = event.data as {
      metadata?: Record<string, string | undefined> | null;
      object?: {
        metadata?: Record<string, string | undefined> | null;
      } | null;
    };
    const metadata = eventData.object?.metadata ?? eventData.metadata ?? {};
    const purchaseKind = metadata.purchase_kind;

    if (purchaseKind !== 'api_plan') {
      return NextResponse.json({ received: true });
    }

    const apiKeyId = metadata.api_key_id;
    const tierKey = metadata.tier_key;
    const credits = Number.parseInt(metadata.credits ?? '0', 10);

    if (!apiKeyId) {
      return NextResponse.json({ received: true });
    }

    if (event.type === 'payment.failed') {
      const { error: updateError } = await supabase
        .from('api_keys')
        .update({
          tier: 'payment_failed',
        })
        .eq('id', apiKeyId)
        .eq('requests_limit', 0);

      if (updateError) {
        console.error('DODO WEBHOOK FAILURE MARK ERROR:', updateError.message);
      }

      return NextResponse.json({ received: true });
    }

    if (!tierKey || !Number.isFinite(credits) || credits <= 0) {
      return NextResponse.json({ received: true });
    }

    const tier = findPricingTierByName(tierKey);

    if (!tier) {
      return NextResponse.json({ received: true });
    }

    await fulfillApiPlanPurchase(apiKeyId, tier.key, credits);

    return NextResponse.json({ received: true });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Invalid webhook signature';

    console.error('DODO WEBHOOK ERROR:', message);

    return NextResponse.json({ error: message }, { status: 401 });
  }
}
