import crypto from 'crypto';
import { hashApiKey } from '@/lib/hash';
import { supabase } from '@/lib/supabase';

type CreateApiKeyRecordOptions = {
  keyHash: string;
  requestsLimit: number;
  tier?: string | null;
  userId?: string | null;
};

type ApiKeyInsertRow = {
  id: string;
};

export function createApiKeyMaterial() {
  const rawKey = `sk_live_${crypto.randomBytes(24).toString('hex')}`;
  const keyHash = hashApiKey(rawKey);

  return {
    rawKey,
    keyHash,
  };
}

export async function createApiKeyRecord({
  keyHash,
  requestsLimit,
  tier = null,
  userId = null,
}: CreateApiKeyRecordOptions) {
  const { data, error } = await supabase
    .from('api_keys')
    .insert({
      key_hash: keyHash,
      user_id: userId,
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
  };
}

export async function findOrCreateApiKeyRecord({
  keyHash,
  requestsLimit,
  tier = null,
  userId = null,
}: CreateApiKeyRecordOptions) {
  const { data: existing, error: readError } = await supabase
    .from('api_keys')
    .select('id')
    .eq('key_hash', keyHash)
    .maybeSingle();

  if (readError) {
    throw new Error(readError.message);
  }

  if (existing) {
    return {
      apiKeyId: (existing as ApiKeyInsertRow).id,
    };
  }

  const { data, error } = await supabase
    .from('api_keys')
    .insert({
      key_hash: keyHash,
      user_id: userId,
      requests_limit: requestsLimit,
      tier,
    })
    .select('id')
    .single();

  if (error && error.code !== '23505') {
    throw new Error(error.message || 'Failed to create API key');
  }

  if (data) {
    return {
      apiKeyId: (data as ApiKeyInsertRow).id,
    };
  }

  const { data: afterConflict, error: afterConflictError } = await supabase
    .from('api_keys')
    .select('id')
    .eq('key_hash', keyHash)
    .maybeSingle();

  if (afterConflictError || !afterConflict) {
    throw new Error(afterConflictError?.message || 'Failed to create API key');
  }

  return {
    apiKeyId: (afterConflict as ApiKeyInsertRow).id,
  };
}
