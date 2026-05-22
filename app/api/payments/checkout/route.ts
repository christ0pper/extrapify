import { type NextRequest, NextResponse } from 'next/server';
import { createApiKeyMaterial } from '@/lib/api-key-factory';
import {
  createCheckoutSessionRecord,
  setCheckoutAccessCookie,
  type CheckoutSource,
} from '@/lib/checkout-session';
import { createOpaqueToken } from '@/lib/crypto';
import { getAuthenticatedDashboardSession } from '@/lib/dashboard-session';
import { getDodoClient } from '@/lib/dodo';
import { getPaymentsEnv } from '@/lib/env';
import { getRequestId, logError, logInfo, logWarn } from '@/lib/observability';
import { createPurchaseHistoryEntry } from '@/lib/purchase-history';
import { findPricingTierByName, type PricingTierKey } from '@/lib/pricing';
import { claimRouteRateLimit } from '@/lib/request-rate-limit';
import { supabase } from '@/lib/supabase';

function expectsJsonRedirect(request: NextRequest) {
  return request.headers.get('x-expect-json') === '1';
}

function buildCheckoutResponse(
  request: NextRequest,
  redirectTo: string,
  init?: ResponseInit
) {
  if (expectsJsonRedirect(request)) {
    return NextResponse.json(
      { redirectTo },
      init
    );
  }

  return NextResponse.redirect(redirectTo, init?.status ?? 303);
}

function getProductIdForTier(tierKey: PricingTierKey) {
  const env = getPaymentsEnv();
  const map: Record<PricingTierKey, string> = {
    builder: env.DODO_PRODUCT_BUILDER_ID,
    scale: env.DODO_PRODUCT_SCALE_ID,
    starter: env.DODO_PRODUCT_STARTER_ID,
  };

  return map[tierKey] ?? null;
}

function absoluteUrl(request: NextRequest, path: string) {
  return new URL(path, request.url).toString();
}

function cancelUrlWithReason(
  request: NextRequest,
  kind: 'api_plan' | 'tip',
  reason: string,
  options?: {
    sessionId?: string;
    source?: CheckoutSource;
    tierKey?: PricingTierKey;
  }
) {
  const params = new URLSearchParams({
    kind,
    reason,
  });

  if (options?.sessionId) {
    params.set('session', options.sessionId);
  }

  if (options?.source) {
    params.set('source', options.source);
  }

  if (options?.tierKey) {
    params.set('tier', options.tierKey);
  }

  return absoluteUrl(request, `/checkout/cancel?${params.toString()}`);
}

export async function POST(request: NextRequest) {
  const requestId = getRequestId(request);
  let purchaseKind: 'api_plan' | 'tip' = 'api_plan';
  let tierKey: PricingTierKey | undefined;
  let checkoutSource: CheckoutSource | undefined;
  let checkoutSessionId: string | undefined;

  try {
    const rateLimit = await claimRouteRateLimit({
      maxAttempts: 12,
      request,
      scope: 'payments-checkout',
      windowSeconds: 600,
    });

    if (!rateLimit.allowed) {
      logWarn('payments.checkout_rate_limited', { requestId });
      if (expectsJsonRedirect(request)) {
        return NextResponse.json(
          { error: 'Too many checkout attempts. Please try again later.' },
          {
            headers: rateLimit.headers,
            status: 429,
          }
        );
      }

      return NextResponse.json(
        { error: 'Too many checkout attempts. Please try again later.' },
        {
          headers: rateLimit.headers,
          status: 429,
        }
      );
    }

    const formData = await request.formData();
    const submittedKind = formData.get('purchaseKind');

    if (submittedKind !== 'api_plan' && submittedKind !== 'tip') {
      return NextResponse.json({ error: 'Invalid purchase kind' }, { status: 400 });
    }

    purchaseKind = submittedKind;

    const dodo = getDodoClient();
    const env = getPaymentsEnv();

    if (purchaseKind === 'tip') {
      if (!env.DODO_PRODUCT_TIP_ID) {
        throw new Error('DODO_PRODUCT_TIP_ID is missing');
      }

      const session = await dodo.checkoutSessions.create({
        cancel_url: absoluteUrl(request, '/checkout/cancel?kind=tip'),
        metadata: {
          purchase_kind: 'tip',
        },
        product_cart: [{ product_id: env.DODO_PRODUCT_TIP_ID, quantity: 1 }],
        return_url: absoluteUrl(request, '/checkout/complete?kind=tip'),
      });

      return buildCheckoutResponse(
        request,
        session.checkout_url ?? cancelUrlWithReason(request, 'tip', 'missing-checkout-url'),
        { status: 303 }
      );
    }

    const tierValue = formData.get('tierKey');
    const sourceValue = formData.get('checkoutSource');
    checkoutSource = sourceValue === 'dashboard' ? 'dashboard' : 'landing';

    if (typeof tierValue !== 'string') {
      return NextResponse.json({ error: 'Missing tier' }, { status: 400 });
    }

    const tier = findPricingTierByName(tierValue);

    if (!tier) {
      return NextResponse.json({ error: 'Unknown tier' }, { status: 400 });
    }

    tierKey = tier.key;

    let apiKeyId: string | null = null;
    let rawKey: string | null = null;
    let keyHash: string | null = null;
    let baseRequestsLimit = 0;
    let userId: string | null = null;

    if (checkoutSource === 'dashboard') {
      const dashboardSession = await getAuthenticatedDashboardSession();

      if (!dashboardSession) {
        throw new Error('Dashboard top-ups require an authenticated dashboard session');
      }

      const { data: existingKey, error: existingKeyError } = await supabase
        .from('api_keys')
        .select('id, requests_limit, user_id')
        .eq('id', dashboardSession.api_key_id)
        .maybeSingle();

      if (existingKeyError || !existingKey) {
        throw new Error(existingKeyError?.message || 'Existing API key was not found');
      }

      apiKeyId = existingKey.id as string;
      baseRequestsLimit = (existingKey.requests_limit as number | null) ?? 0;
      userId = (existingKey.user_id as string | null) ?? null;
    } else {
      const pendingKey = createApiKeyMaterial();
      rawKey = pendingKey.rawKey;
      keyHash = pendingKey.keyHash;
    }

    const productId = getProductIdForTier(tier.key);

    if (!productId) {
      throw new Error(`Missing Dodo product ID for ${tier.key}`);
    }

    const session = await dodo.checkoutSessions.create({
      cancel_url: absoluteUrl(
        request,
        `/checkout/cancel?kind=api_plan&tier=${tier.key}&source=${checkoutSource}`
      ),
      metadata: {
        purchase_kind: 'api_plan',
        tier_key: tier.key,
        credits: String(tier.credits),
        base_requests_limit: String(baseRequestsLimit),
        source: checkoutSource,
        ...(apiKeyId ? { api_key_id: apiKeyId } : {}),
        ...(keyHash ? { key_hash: keyHash } : {}),
      },
      product_cart: [{ product_id: productId, quantity: 1 }],
      return_url: absoluteUrl(request, '/checkout/complete?kind=api_plan'),
    });

    checkoutSessionId = session.session_id;

    if (!checkoutSessionId) {
      throw new Error('Checkout session was created without a session ID');
    }

    const accessToken = createOpaqueToken();

    await createCheckoutSessionRecord({
      accessToken,
      apiKeyId,
      baseRequestsLimit,
      checkoutSessionId,
      keyHash,
      rawKey,
      source: checkoutSource,
      tierKey: tier.key,
      userId,
    });

    await setCheckoutAccessCookie({
      accessToken,
      sessionId: checkoutSessionId,
      source: checkoutSource,
    });

    await createPurchaseHistoryEntry({
      amountUsd: tier.priceUsd,
      apiKeyId,
      checkoutSessionId,
      credits: tier.credits,
      metadata: {
        tier_name: tier.name,
      },
      purchaseKind: 'api_plan',
      source: checkoutSource,
      status: 'pending',
      tierKey: tier.key,
      userId,
    });

    logInfo('payments.checkout_created', {
      apiKeyId,
      checkoutSessionId,
      purchaseKind,
      requestId,
      source: checkoutSource,
      tierKey: tier.key,
      userId,
    });

    return buildCheckoutResponse(
      request,
      session.checkout_url ??
        cancelUrlWithReason(request, 'api_plan', 'missing-checkout-url', {
          sessionId: checkoutSessionId,
          source: checkoutSource,
          tierKey: tier.key,
        }),
      { status: 303 }
    );
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Unable to create checkout';
    const publicReason =
      checkoutSource === 'dashboard'
        ? 'dashboard-session-required'
        : 'checkout-unavailable';

    logError('payments.checkout_failed', {
      checkoutSessionId,
      message,
      purchaseKind,
      requestId,
      source: checkoutSource,
      tierKey,
    });

    return buildCheckoutResponse(
      request,
      cancelUrlWithReason(request, purchaseKind, publicReason, {
        sessionId: checkoutSessionId,
        source: checkoutSource,
        tierKey,
      }),
      { status: 303 }
    );
  }
}
