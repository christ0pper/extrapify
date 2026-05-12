import crypto from 'crypto';
import { hashApiKey } from '@/lib/hash';
import { supabase } from '@/lib/supabase';

type CreateApiKeyOptions = {
  requestsLimit: number;
  tier?: string | null;
};

type ApiKeyInsertRow = {
  id: string;
};

export async function createApiKeyRecord({
  requestsLimit,
  tier = null,
}: CreateApiKeyOptions) {
  const rawKey = `sk_live_${crypto.randomBytes(24).toString('hex')}`;
  const keyHash = hashApiKey(rawKey);

  const { data, error } = await supabase
    .from('api_keys')
    .insert({
      key_hash: keyHash,
      requests_limit: requestsLimit,
      tier,
    })
    .select('id')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Failed to create API key');
  }

  return {
    apiKeyId: (data as ApiKeyInsertRow).id,
    rawKey,
  };
}
