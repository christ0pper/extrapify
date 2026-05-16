import { NextRequest, NextResponse } from 'next/server';
import { createApiKeyMaterial } from '@/lib/api-key-factory';
import { findApiKeyByRawKey, normalizeApiKey } from '@/lib/api-keys';
import {
  serializeCheckoutState,
  setCheckoutStateCookie,
  type CheckoutCookieState,
} from '@/lib/checkout-state';
import { getDodoClient } from '@/lib/dodo';
import { createPurchaseHistoryEntry } from '@/lib/purchase-history';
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
  tierKey?: PricingTierKey,
  source?: 'landing' | 'dashboard',
  stateToken?: string
) {
  const params = new URLSearchParams({
    kind,
    reason,
  });

  if (tierKey) {
    params.set('tier', tierKey);
  }

  if (source) {
    params.set('source', source);
  }

  if (stateToken) {
    params.set('state', stateToken);
  }

  return absoluteUrl(request, `/checkout/cancel?${params.toString()}`);
}

export async function POST(request: NextRequest) {
  let submittedKind: 'api_plan' | 'tip' = 'api_plan';
  let submittedTier: PricingTierKey | undefined;
  let submittedSource: 'landing' | 'dashboard' | undefined;
  let submittedStateToken: string | undefined;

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
    const sourceValue = formData.get('checkoutSource');
    const checkoutSource =
      sourceValue === 'dashboard' ? 'dashboard' : 'landing';
    submittedSource = checkoutSource;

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
    let apiKeyId: string | null = null;
    let rawKey: string;
    let keyHash: string | null = null;
    let baseRequestsLimit = 0;
    let userId: string | null = null;

    if (existingApiKeyInput) {
      const { data: existingKey, error: existingKeyError } = await findApiKeyByRawKey<{
        id: string;
        requests_limit: number | null;
        user_id: string | null;
      }>(existingApiKeyInput, 'id, requests_limit, user_id');

      if (existingKeyError || !existingKey) {
        throw new Error('Existing API key was not found');
      }

      apiKeyId = existingKey.id;
      rawKey = existingApiKeyInput;
      baseRequestsLimit = existingKey.requests_limit ?? 0;
      userId = existingKey.user_id ?? null;
    } else if (checkoutSource === 'dashboard') {
      throw new Error('Dashboard top-ups require an existing API key');
    } else {
      const pendingKey = createApiKeyMaterial();
      rawKey = pendingKey.rawKey;
      keyHash = pendingKey.keyHash;
    }

    const pendingState: CheckoutCookieState = {
      kind: 'api_plan',
      apiKeyId,
      rawKey,
      keyHash,
      tierKey: tier.key,
      baseRequestsLimit,
      checkoutSessionId: '',
      source: checkoutSource,
    };
    const stateToken = encodeURIComponent(serializeCheckoutState(pendingState));
    submittedStateToken = stateToken;

    const session = await dodo.checkoutSessions.create({
      product_cart: [{ product_id: productId, quantity: 1 }],
      metadata: {
        purchase_kind: 'api_plan',
        tier_key: tier.key,
        credits: String(tier.credits),
        base_requests_limit: String(baseRequestsLimit),
        source: checkoutSource,
        ...(apiKeyId ? { api_key_id: apiKeyId } : {}),
        ...(keyHash ? { key_hash: keyHash } : {}),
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
      keyHash,
      tierKey: tier.key,
      baseRequestsLimit,
      checkoutSessionId: session.session_id,
      source: checkoutSource,
    };

    await setCheckoutStateCookie(state);
    await createPurchaseHistoryEntry({
      checkoutSessionId: session.session_id,
      apiKeyId,
      userId,
      purchaseKind: 'api_plan',
      source: checkoutSource,
      tierKey: tier.key,
      credits: tier.credits,
      amountUsd: tier.priceUsd,
      status: 'pending',
      metadata: {
        tier_name: tier.name,
      },
    });

    return NextResponse.redirect(
      session.checkout_url ??
        cancelUrlWithReason(
          request,
          'api_plan',
          'missing-checkout-url',
          tier.key,
          checkoutSource,
          stateToken
        ),
      303
    );
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Unable to create checkout';

    console.error('DODO CHECKOUT ERROR:', message);

    return NextResponse.redirect(
      cancelUrlWithReason(
        request,
        submittedKind,
        message,
        submittedTier,
        submittedSource,
        submittedStateToken
      ),
      303
    );
  }
}
