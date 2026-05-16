import { NextRequest, NextResponse } from 'next/server';
import { createApiKeyRecord } from '@/lib/api-key-factory';
import { findApiKeyByRawKey, normalizeApiKey } from '@/lib/api-keys';
import {
  serializeCheckoutState,
  setCheckoutStateCookie,
  type CheckoutCookieState,
} from '@/lib/checkout-state';
import { getDodoClient } from '@/lib/dodo';
import { findPricingTierByName, type PricingTierKey } from '@/lib/pricing';

function getProductIdForTier(tierKey: PricingTierKey) {
  const map: Record<PricingTierKey, string | undefined> = {
    starter: process.env.DODO_PRODUCT_STARTER_ID,
    builder: process.env.DODO_PRODUCT_BUILDER_ID,
    scale: process.env.DODO_PRODUCT_SCALE_ID,
  };

  return map[tierKey] ?? null;
}

function getTipProductId() {
  return process.env.DODO_PRODUCT_TIP_ID ?? null;
}

function absoluteUrl(request: NextRequest, path: string) {
  return new URL(path, request.url).toString();
}

function cancelUrlWithReason(
  request: NextRequest,
  kind: 'api_plan' | 'tip',
  reason: string,
  tierKey?: PricingTierKey
) {
  const params = new URLSearchParams({
    kind,
    reason,
  });

  if (tierKey) {
    params.set('tier', tierKey);
  }

  return absoluteUrl(request, `/checkout/cancel?${params.toString()}`);
}

export async function POST(request: NextRequest) {
  let submittedKind: 'api_plan' | 'tip' = 'api_plan';
  let submittedTier: PricingTierKey | undefined;

  try {
    const formData = await request.formData();
    const purchaseKind = formData.get('purchaseKind');

    if (purchaseKind !== 'api_plan' && purchaseKind !== 'tip') {
      return NextResponse.json({ error: 'Invalid purchase kind' }, { status: 400 });
    }

    submittedKind = purchaseKind;

    const dodo = getDodoClient();

    if (purchaseKind === 'tip') {
      const tipProductId = getTipProductId();

      if (!tipProductId) {
        throw new Error('DODO_PRODUCT_TIP_ID is missing');
      }

      const session = await dodo.checkoutSessions.create({
        product_cart: [{ product_id: tipProductId, quantity: 1 }],
        metadata: {
          purchase_kind: 'tip',
        },
        return_url: absoluteUrl(request, '/checkout/complete?kind=tip'),
        cancel_url: absoluteUrl(request, '/checkout/cancel?kind=tip'),
      });

      return NextResponse.redirect(
        session.checkout_url ??
          cancelUrlWithReason(request, 'tip', 'missing-checkout-url'),
        303
      );
    }

    const tierValue = formData.get('tierKey');

    if (typeof tierValue !== 'string') {
      return NextResponse.json({ error: 'Missing tier' }, { status: 400 });
    }

    const tier = findPricingTierByName(tierValue);

    if (!tier) {
      return NextResponse.json({ error: 'Unknown tier' }, { status: 400 });
    }

    submittedTier = tier.key;

    const productId = getProductIdForTier(tier.key);

    if (!productId) {
      throw new Error(`Missing Dodo product ID for ${tier.key}`);
    }

    const existingApiKeyInput = normalizeApiKey(formData.get('existingApiKey'));
    let apiKeyId: string;
    let rawKey: string;
    let baseRequestsLimit = 0;

    if (existingApiKeyInput) {
      const { data: existingKey, error: existingKeyError } = await findApiKeyByRawKey<{
        id: string;
        requests_limit: number | null;
      }>(existingApiKeyInput, 'id, requests_limit');

      if (existingKeyError || !existingKey) {
        throw new Error('Existing API key was not found');
      }

      apiKeyId = existingKey.id;
      rawKey = existingApiKeyInput;
      baseRequestsLimit = existingKey.requests_limit ?? 0;
    } else {
      const createdKey = await createApiKeyRecord({
        requestsLimit: 0,
        tier: null,
      });

      apiKeyId = createdKey.apiKeyId;
      rawKey = createdKey.rawKey;
    }

    const pendingState: CheckoutCookieState = {
      kind: 'api_plan',
      apiKeyId,
      rawKey,
      tierKey: tier.key,
      baseRequestsLimit,
      checkoutSessionId: '',
    };
    const stateToken = encodeURIComponent(serializeCheckoutState(pendingState));

    const session = await dodo.checkoutSessions.create({
      product_cart: [{ product_id: productId, quantity: 1 }],
      metadata: {
        purchase_kind: 'api_plan',
        api_key_id: apiKeyId,
        tier_key: tier.key,
        credits: String(tier.credits),
        base_requests_limit: String(baseRequestsLimit),
      },
      return_url: absoluteUrl(
        request,
        `/checkout/complete?kind=api_plan&tier=${tier.key}&state=${stateToken}`
      ),
      cancel_url: absoluteUrl(
        request,
        `/checkout/cancel?kind=api_plan&tier=${tier.key}&state=${stateToken}`
      ),
    });

    const state: CheckoutCookieState = {
      kind: 'api_plan',
      apiKeyId,
      rawKey,
      tierKey: tier.key,
      baseRequestsLimit,
      checkoutSessionId: session.session_id,
    };

    await setCheckoutStateCookie(state);

    return NextResponse.redirect(
      session.checkout_url ??
        cancelUrlWithReason(
          request,
          'api_plan',
          'missing-checkout-url',
          tier.key
        ),
      303
    );
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Unable to create checkout';

    console.error('DODO CHECKOUT ERROR:', message);

    return NextResponse.redirect(
      cancelUrlWithReason(request, submittedKind, message, submittedTier),
      303
    );
  }
}
