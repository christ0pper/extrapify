import { findPricingTierByName, type PricingTierKey } from '@/lib/pricing';
import { supabase } from '@/lib/supabase';

type ApiKeyRow = {
  id: string;
  requests_limit: number | null;
};

export async function fulfillApiPlanPurchase(
  apiKeyId: string,
  tierKey: PricingTierKey,
  credits: number
) {
  if (!apiKeyId || !Number.isFinite(credits) || credits <= 0) {
    return false;
  }

  const tier = findPricingTierByName(tierKey);

  if (!tier) {
    return false;
  }

  const { data, error } = await supabase
    .from('api_keys')
    .select('id, requests_limit')
    .eq('id', apiKeyId)
    .maybeSingle();

  if (error || !data) {
    return false;
  }

  const keyRow = data as ApiKeyRow;
  const currentLimit = keyRow.requests_limit ?? 0;

  if (currentLimit >= credits) {
    return true;
  }

  const { error: updateError } = await supabase
    .from('api_keys')
    .update({
      requests_limit: credits,
      tier: tier.key,
    })
    .eq('id', apiKeyId);

  if (updateError) {
    console.error('PAYMENT FULFILLMENT ERROR:', updateError.message);
    return false;
  }

  return true;
}
