import { findOrCreateApiKeyRecord } from '@/lib/api-key-factory';
import { findPricingTierByName, type PricingTierKey } from '@/lib/pricing';
import { claimPurchaseFulfillment } from '@/lib/purchase-history';
import { logError } from '@/lib/observability';
import { supabase } from '@/lib/supabase';

type FulfillApiPlanPurchaseResult = {
  apiKeyId: string | null;
  success: boolean;
};

export async function fulfillApiPlanPurchase(
  apiKeyId: string | null,
  tierKey: PricingTierKey,
  credits: number,
  baseRequestsLimit = 0,
  checkoutSessionId?: string,
  keyHash?: string | null
): Promise<FulfillApiPlanPurchaseResult> {
  void baseRequestsLimit;

  if (!Number.isFinite(credits) || credits <= 0) {
    return { apiKeyId, success: false };
  }

  const tier = findPricingTierByName(tierKey);

  if (!tier) {
    return { apiKeyId, success: false };
  }

  let resolvedApiKeyId = apiKeyId;

  if (!resolvedApiKeyId) {
    if (!keyHash) {
      return { apiKeyId: null, success: false };
    }

    try {
      const created = await findOrCreateApiKeyRecord({
        keyHash,
        requestsLimit: 0,
        tier: null,
      });
      resolvedApiKeyId = created.apiKeyId;
    } catch (error: unknown) {
      logError('payments.fulfillment_key_create_failed', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      return { apiKeyId: null, success: false };
    }
  }

  if (!checkoutSessionId) {
    return { apiKeyId: resolvedApiKeyId, success: false };
  }

  const fulfillmentClaim = await claimPurchaseFulfillment(checkoutSessionId);

  if (fulfillmentClaim === 'already_claimed') {
    return { apiKeyId: resolvedApiKeyId, success: true };
  }

  if (fulfillmentClaim !== 'claimed') {
    return { apiKeyId: resolvedApiKeyId, success: false };
  }

  const { data, error } = await supabase.rpc('grant_api_key_credits', {
    p_api_key_id: resolvedApiKeyId,
    p_checkout_session_id: checkoutSessionId,
    p_credits: credits,
    p_metadata: {
      tier_key: tier.key,
      tier_name: tier.name,
    },
    p_tier: tier.key,
  });

  if (error) {
    logError('payments.fulfillment_credit_grant_failed', {
      apiKeyId: resolvedApiKeyId,
      checkoutSessionId,
      error: error.message,
      tierKey: tier.key,
    });
    return { apiKeyId: resolvedApiKeyId, success: false };
  }

  if (data !== true) {
    return { apiKeyId: resolvedApiKeyId, success: false };
  }

  return { apiKeyId: resolvedApiKeyId, success: true };
}
