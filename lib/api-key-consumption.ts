import { hashApiKey } from '@/lib/hash';
import { supabase } from '@/lib/supabase';

export type ConsumedApiKey = {
  apiKeyId: string | null;
  createdAt: string | null;
  requestsLimit: number;
  requestsUsed: number;
  success: boolean;
  tier: string | null;
  userId: string | null;
  failureReason: 'credits_exhausted' | 'invalid_api_key' | 'rate_limited' | 'request_rejected' | null;
};

type ConsumeApiKeyRow = {
  api_key_id: string | null;
  created_at: string | null;
  failure_reason: ConsumedApiKey['failureReason'];
  requests_limit: number | null;
  requests_used: number | null;
  success: boolean;
  tier: string | null;
  user_id: string | null;
};

export async function consumeApiKeyRequest(rawKey: string): Promise<ConsumedApiKey> {
  const { data, error } = await supabase.rpc('consume_api_key_request', {
    p_key_hash: hashApiKey(rawKey),
  });

  if (error) {
    throw new Error(`Failed to validate API key quota: ${error.message}`);
  }

  const row = Array.isArray(data) ? (data[0] as ConsumeApiKeyRow | undefined) : undefined;

  if (!row) {
    return {
      apiKeyId: null,
      createdAt: null,
      failureReason: 'invalid_api_key',
      requestsLimit: 0,
      requestsUsed: 0,
      success: false,
      tier: null,
      userId: null,
    };
  }

  return {
    apiKeyId: row.api_key_id,
    createdAt: row.created_at,
    failureReason: row.failure_reason,
    requestsLimit: row.requests_limit ?? 0,
    requestsUsed: row.requests_used ?? 0,
    success: row.success,
    tier: row.tier,
    userId: row.user_id,
  };
}

export async function refundConsumedApiKeyRequest(apiKeyId: string) {
  const { error } = await supabase.rpc('adjust_api_key_usage', {
    p_delta: -1,
    p_key_id: apiKeyId,
  });

  if (error) {
    throw new Error(`Failed to refund API key quota: ${error.message}`);
  }
}
