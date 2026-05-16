import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';
import { cookies } from 'next/headers';
import { findPricingTierByName, type PricingTierKey } from '@/lib/pricing';

const CHECKOUT_COOKIE_NAME = 'checkout-state';
const CHECKOUT_COOKIE_MAX_AGE = 60 * 30;

export type CheckoutCookieState = {
  kind: 'api_plan';
  apiKeyId: string | null;
  rawKey: string;
  keyHash: string | null;
  tierKey: PricingTierKey;
  baseRequestsLimit: number;
  checkoutSessionId: string;
  source: 'landing' | 'dashboard';
};

function getSecretKey() {
  const secret = process.env.PURCHASE_STATE_SECRET?.trim();

  if (!secret) {
    throw new Error('PURCHASE_STATE_SECRET is missing');
  }

  return createHash('sha256').update(secret).digest();
}

function encrypt(value: string) {
  const iv = randomBytes(12);
  const key = getSecretKey();
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${iv.toString('base64url')}.${authTag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

function decrypt(value: string) {
  const [ivPart, authTagPart, encryptedPart] = value.split('.');

  if (!ivPart || !authTagPart || !encryptedPart) {
    throw new Error('Invalid checkout cookie');
  }

  const decipher = createDecipheriv(
    'aes-256-gcm',
    getSecretKey(),
    Buffer.from(ivPart, 'base64url')
  );

  decipher.setAuthTag(Buffer.from(authTagPart, 'base64url'));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encryptedPart, 'base64url')),
    decipher.final(),
  ]);

  return decrypted.toString('utf8');
}

function getCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/checkout',
    maxAge: CHECKOUT_COOKIE_MAX_AGE,
  };
}

export async function setCheckoutStateCookie(state: CheckoutCookieState) {
  const cookieStore = await cookies();
  cookieStore.set(
    CHECKOUT_COOKIE_NAME,
    encrypt(JSON.stringify(state)),
    getCookieOptions()
  );
}

export async function clearCheckoutStateCookie() {
  const cookieStore = await cookies();
  cookieStore.set(CHECKOUT_COOKIE_NAME, '', {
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

export async function readCheckoutStateCookie() {
  const cookieStore = await cookies();
  const value = cookieStore.get(CHECKOUT_COOKIE_NAME)?.value;

  if (!value) {
    return null;
  }

  try {
    const parsed = JSON.parse(decrypt(value)) as CheckoutCookieState;
    const tier = findPricingTierByName(parsed.tierKey);

    if (!tier) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

export function serializeCheckoutState(state: CheckoutCookieState) {
  return encrypt(JSON.stringify(state));
}

export function parseCheckoutState(value: string | null | undefined) {
  if (!value) {
    return null;
  }

  try {
    const parsed = JSON.parse(decrypt(value)) as CheckoutCookieState;
    const tier = findPricingTierByName(parsed.tierKey);

    if (!tier) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}
