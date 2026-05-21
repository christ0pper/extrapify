import { cookies } from 'next/headers';
import { decryptText, encryptText, hashValue } from '@/lib/crypto';
import { supabase } from '@/lib/supabase';
import { type PricingTierKey } from '@/lib/pricing';

const CHECKOUT_ACCESS_COOKIE = 'checkout-access';
const CHECKOUT_ACCESS_MAX_AGE = 60 * 30;

export type CheckoutSource = 'landing' | 'dashboard';
export type CheckoutSessionStatus =
  | 'pending'
  | 'succeeded'
  | 'failed'
  | 'cancelled'
  | 'requires_payment_method'
  | 'requires_merchant_action'
  | 'processing';

export type CheckoutAccessCookieState = {
  accessToken: string;
  sessionId: string;
  source: CheckoutSource;
};

export type CheckoutSessionRecord = {
  access_token_hash: string;
  api_key_id: string | null;
  base_requests_limit: number | null;
  checkout_session_id: string;
  created_at: string;
  expires_at: string;
  key_hash: string | null;
  raw_key_encrypted: string | null;
  revealed_at: string | null;
  source: CheckoutSource;
  status: CheckoutSessionStatus;
  tier_key: PricingTierKey;
  updated_at: string;
  user_id: string | null;
};

function getCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: CHECKOUT_ACCESS_MAX_AGE,
  };
}

function serializeCookieValue(state: CheckoutAccessCookieState) {
  return encryptText(JSON.stringify(state));
}

function parseCookieValue(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  try {
    return JSON.parse(decryptText(value)) as CheckoutAccessCookieState;
  } catch {
    return null;
  }
}

export async function setCheckoutAccessCookie(state: CheckoutAccessCookieState) {
  const cookieStore = await cookies();
  cookieStore.set(CHECKOUT_ACCESS_COOKIE, serializeCookieValue(state), getCookieOptions());
}

export async function readCheckoutAccessCookie() {
  const cookieStore = await cookies();
  const value = cookieStore.get(CHECKOUT_ACCESS_COOKIE)?.value;
  return parseCookieValue(value);
}

export async function clearCheckoutAccessCookie() {
  const cookieStore = await cookies();
  cookieStore.set(CHECKOUT_ACCESS_COOKIE, '', {
    ...getCookieOptions(),
    maxAge: 0,
  });
}

export function buildCheckoutCleanupPath(redirectTo: string) {
  const params = new URLSearchParams({
    to: redirectTo.startsWith('/') ? redirectTo : '/',
  });

  return `/checkout/cleanup?${params.toString()}`;
}

export async function createCheckoutSessionRecord({
  accessToken,
  apiKeyId,
  baseRequestsLimit,
  checkoutSessionId,
  keyHash,
  rawKey,
  source,
  status = 'pending',
  tierKey,
  userId,
}: {
  accessToken: string;
  apiKeyId: string | null;
  baseRequestsLimit: number;
  checkoutSessionId: string;
  keyHash: string | null;
  rawKey: string | null;
  source: CheckoutSource;
  status?: CheckoutSessionStatus;
  tierKey: PricingTierKey;
  userId: string | null;
}) {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + CHECKOUT_ACCESS_MAX_AGE * 1000).toISOString();

  const { error } = await supabase.from('checkout_sessions').upsert(
    {
      access_token_hash: hashValue(accessToken),
      api_key_id: apiKeyId,
      base_requests_limit: baseRequestsLimit,
      checkout_session_id: checkoutSessionId,
      expires_at: expiresAt,
      key_hash: keyHash,
      raw_key_encrypted: rawKey ? encryptText(rawKey) : null,
      source,
      status,
      tier_key: tierKey,
      updated_at: now.toISOString(),
      user_id: userId,
    },
    {
      onConflict: 'checkout_session_id',
    }
  );

  if (error) {
    throw new Error(`Failed to persist checkout session: ${error.message}`);
  }
}

export async function getCheckoutSessionRecord(checkoutSessionId: string) {
  const { data, error } = await supabase
    .from('checkout_sessions')
    .select(
      [
        'access_token_hash',
        'api_key_id',
        'base_requests_limit',
        'checkout_session_id',
        'created_at',
        'expires_at',
        'key_hash',
        'raw_key_encrypted',
        'revealed_at',
        'source',
        'status',
        'tier_key',
        'updated_at',
        'user_id',
      ].join(', ')
    )
    .eq('checkout_session_id', checkoutSessionId)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to load checkout session: ${error.message}`);
  }

  return (data as CheckoutSessionRecord | null) ?? null;
}

export async function updateCheckoutSessionStatus(
  checkoutSessionId: string,
  status: CheckoutSessionStatus
) {
  const { error } = await supabase
    .from('checkout_sessions')
    .update({
      status,
      updated_at: new Date().toISOString(),
    })
    .eq('checkout_session_id', checkoutSessionId);

  if (error) {
    throw new Error(`Failed to update checkout session status: ${error.message}`);
  }
}

export async function markCheckoutSessionRevealed(checkoutSessionId: string) {
  const timestamp = new Date().toISOString();
  const { error } = await supabase
    .from('checkout_sessions')
    .update({
      revealed_at: timestamp,
      updated_at: timestamp,
    })
    .eq('checkout_session_id', checkoutSessionId)
    .is('revealed_at', null);

  if (error) {
    throw new Error(`Failed to mark checkout session as revealed: ${error.message}`);
  }
}

export function canAccessCheckoutSession(
  session: CheckoutSessionRecord,
  cookieState: CheckoutAccessCookieState | null
) {
  if (!cookieState) {
    return false;
  }

  if (cookieState.sessionId !== session.checkout_session_id) {
    return false;
  }

  return hashValue(cookieState.accessToken) === session.access_token_hash;
}

export function getCheckoutSessionRawKey(
  session: CheckoutSessionRecord,
  cookieState: CheckoutAccessCookieState | null
) {
  if (!session.raw_key_encrypted || !canAccessCheckoutSession(session, cookieState)) {
    return null;
  }

  return decryptText(session.raw_key_encrypted);
}
