import { supabase } from '@/lib/supabase';

export type PurchaseHistoryStatus =
  | 'pending'
  | 'succeeded'
  | 'failed'
  | 'cancelled'
  | 'requires_payment_method'
  | 'requires_merchant_action';

type CreatePurchaseHistoryInput = {
  checkoutSessionId: string;
  apiKeyId?: string | null;
  userId?: string | null;
  purchaseKind: 'api_plan' | 'tip';
  source: 'landing' | 'dashboard';
  tierKey?: string | null;
  credits?: number | null;
  amountUsd?: number | null;
  status?: PurchaseHistoryStatus;
  failureReason?: string | null;
  metadata?: Record<string, string>;
};

type PurchaseHistoryRow = {
  status: PurchaseHistoryStatus;
  fulfilled_at: string | null;
};

export async function createPurchaseHistoryEntry({
  checkoutSessionId,
  apiKeyId = null,
  userId = null,
  purchaseKind,
  source,
  tierKey = null,
  credits = null,
  amountUsd = null,
  status = 'pending',
  failureReason = null,
  metadata = {},
}: CreatePurchaseHistoryInput) {
  const { error } = await supabase.from('purchase_history').upsert(
    {
      checkout_session_id: checkoutSessionId,
      api_key_id: apiKeyId,
      user_id: userId,
      purchase_kind: purchaseKind,
      source,
      tier_key: tierKey,
      credits,
      amount_usd: amountUsd,
      status,
      failure_reason: failureReason,
      metadata,
      updated_at: new Date().toISOString(),
    },
    {
      onConflict: 'checkout_session_id',
    }
  );

  if (error) {
    console.error('PURCHASE HISTORY CREATE ERROR:', error.message);
  }
}

export async function updatePurchaseHistoryStatus(
  checkoutSessionId: string,
  status: PurchaseHistoryStatus,
  failureReason?: string | null
) {
  const payload: Record<string, string | null> = {
    status,
    failure_reason: failureReason ?? null,
    updated_at: new Date().toISOString(),
  };

  if (status === 'succeeded') {
    payload.fulfilled_at = new Date().toISOString();
  }

  const { error } = await supabase
    .from('purchase_history')
    .update(payload)
    .eq('checkout_session_id', checkoutSessionId);

  if (error) {
    console.error('PURCHASE HISTORY STATUS ERROR:', error.message);
  }
}

export async function claimPurchaseFulfillment(checkoutSessionId: string) {
  const timestamp = new Date().toISOString();
  const { data, error } = await supabase
    .from('purchase_history')
    .update({
      status: 'succeeded',
      fulfilled_at: timestamp,
      updated_at: timestamp,
      failure_reason: null,
    })
    .eq('checkout_session_id', checkoutSessionId)
    .is('fulfilled_at', null)
    .select('status, fulfilled_at')
    .maybeSingle();

  if (error) {
    console.error('PURCHASE HISTORY CLAIM ERROR:', error.message);
    return false;
  }

  if (data) {
    return true;
  }

  const { data: existing, error: existingError } = await supabase
    .from('purchase_history')
    .select('status, fulfilled_at')
    .eq('checkout_session_id', checkoutSessionId)
    .maybeSingle();

  if (existingError) {
    console.error('PURCHASE HISTORY READ ERROR:', existingError.message);
    return false;
  }

  const row = existing as PurchaseHistoryRow | null;
  return row?.status === 'succeeded' && Boolean(row.fulfilled_at);
}
