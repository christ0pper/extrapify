import { NextRequest, NextResponse } from 'next/server';
import { getDodoClient } from '@/lib/dodo';
import { fulfillApiPlanPurchase } from '@/lib/payment-fulfillment';
import { findPricingTierByName } from '@/lib/pricing';
import { updatePurchaseHistoryStatus } from '@/lib/purchase-history';
import { supabase } from '@/lib/supabase';

const FAILURE_EVENT_TO_TIER: Record<string, string> = {
  'payment.failed': 'payment_failed',
  'payment.cancelled': 'payment_cancelled',
};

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

    if (
      event.type !== 'payment.succeeded' &&
      event.type !== 'payment.failed' &&
      event.type !== 'payment.cancelled'
    ) {
      return NextResponse.json({ received: true });
    }

    const eventData = event.data as {
      metadata?: Record<string, string | undefined> | null;
      object?: {
        metadata?: Record<string, string | undefined> | null;
        checkout_session_id?: string | null;
      } | null;
    };
    const metadata = eventData.object?.metadata ?? eventData.metadata ?? {};
    const purchaseKind = metadata.purchase_kind;
    const checkoutSessionId = eventData.object?.checkout_session_id ?? null;

    if (purchaseKind !== 'api_plan') {
      return NextResponse.json({ received: true });
    }

    const apiKeyId = metadata.api_key_id ?? null;
    const keyHash = metadata.key_hash ?? null;
    const tierKey = metadata.tier_key;
    const credits = Number.parseInt(metadata.credits ?? '0', 10);
    const baseRequestsLimit = Number.parseInt(
      metadata.base_requests_limit ?? '0',
      10
    );

    if (!apiKeyId && !keyHash) {
      return NextResponse.json({ received: true });
    }

    const failureTier = FAILURE_EVENT_TO_TIER[event.type];

    if (failureTier) {
      if (checkoutSessionId) {
        await updatePurchaseHistoryStatus(
          checkoutSessionId,
          failureTier === 'payment_cancelled' ? 'cancelled' : 'failed'
        );
      }

      if (apiKeyId) {
        const { error: updateError } = await supabase
          .from('api_keys')
          .update({
            tier: failureTier,
          })
          .eq('id', apiKeyId)
          .eq('requests_limit', 0);

        if (updateError) {
          console.error('DODO WEBHOOK FAILURE MARK ERROR:', updateError.message);
        }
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

    await fulfillApiPlanPurchase(
      apiKeyId,
      tier.key,
      credits,
      Number.isFinite(baseRequestsLimit) ? baseRequestsLimit : 0,
      checkoutSessionId ?? undefined,
      keyHash
    );

    return NextResponse.json({ received: true });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Invalid webhook signature';

    console.error('DODO WEBHOOK ERROR:', message);

    return NextResponse.json({ error: message }, { status: 401 });
  }
}
