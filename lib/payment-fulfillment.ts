import { findOrCreateApiKeyRecord } from '@/lib/api-key-factory';
import { findPricingTierByName, type PricingTierKey } from '@/lib/pricing';
import { claimPurchaseFulfillment } from '@/lib/purchase-history';
import { supabase } from '@/lib/supabase';

type ApiKeyRow = {
  id: string;
  requests_limit: number | null;
};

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
      console.error(
        'PAYMENT FULFILLMENT KEY CREATE ERROR:',
        error instanceof Error ? error.message : 'Unknown error'
      );
      return { apiKeyId: null, success: false };
    }
  }

  if (checkoutSessionId) {
    const canApply = await claimPurchaseFulfillment(checkoutSessionId);

    if (!canApply) {
      return { apiKeyId: resolvedApiKeyId, success: true };
    }
  }

  const { data, error } = await supabase
    .from('api_keys')
    .select('id, requests_limit')
    .eq('id', resolvedApiKeyId)
    .maybeSingle();

  if (error || !data) {
    return { apiKeyId: resolvedApiKeyId, success: false };
  }

  const keyRow = data as ApiKeyRow;
  const currentLimit = keyRow.requests_limit ?? 0;

  const nextLimit = checkoutSessionId
    ? currentLimit + credits
    : Math.max(currentLimit, baseRequestsLimit + credits);

  if (currentLimit >= nextLimit) {
    return { apiKeyId: resolvedApiKeyId, success: true };
  }

  const { error: updateError } = await supabase
    .from('api_keys')
    .update({
      requests_limit: nextLimit,
      tier: tier.key,
    })
    .eq('id', resolvedApiKeyId);

  if (updateError) {
    console.error('PAYMENT FULFILLMENT ERROR:', updateError.message);
    return { apiKeyId: resolvedApiKeyId, success: false };
  }

  return { apiKeyId: resolvedApiKeyId, success: true };
}
