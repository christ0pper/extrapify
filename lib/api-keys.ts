import { hashApiKey } from './hash';
import { supabase } from './supabase';

export function normalizeApiKey(key: unknown) {
  if (typeof key !== 'string') {
    return null;
  }

  const trimmed = key.trim();
  return trimmed || null;
}

export async function findApiKeyByRawKey<TData extends Record<string, unknown>>(
  rawKey: string,
  columns = '*'
): Promise<{ data: TData | null; error: unknown }> {
  const normalizedKey = normalizeApiKey(rawKey);

  if (!normalizedKey) {
    return {
      data: null,
      error: null,
    };
  }

  const result = await supabase
    .from('api_keys')
    .select(columns)
    .eq('key_hash', hashApiKey(normalizedKey))
    .maybeSingle();

  return result as unknown as { data: TData | null; error: unknown };
}
